"""Runs the picture model (FLUX.2 klein base 4B, Apache 2.0) on this machine. Nothing is sent anywhere.

HERO_MODEL is the folder with its parts: text_encoder, tokenizer, transformer, vae. Needs torch, diffusers and transformers.
"""

import gc
import hashlib
import os

import numpy as np
import torch
from diffusers import AutoencoderKLFlux2, Flux2KleinPipeline as Klein, Flux2Transformer2DModel
from PIL import Image
from transformers import AutoTokenizer, Qwen3ForCausalLM

from shapes import WORK

MODEL = os.environ.get("HERO_MODEL", WORK + "model")
HALF = torch.bfloat16


def load(name, size=None):
    im = Image.open(WORK + name).convert("RGB")
    im = im.resize((size, size), Image.LANCZOS) if size else im
    im = im.crop((0, 0, im.width // 16 * 16, im.height // 16 * 16))
    return torch.from_numpy(np.asarray(im).astype(np.float32) / 127.5 - 1).permute(2, 0, 1)[None]


class Model:
    def __init__(self, prompts):
        # words first, then pictures, so both never sit in memory together
        self.words = {p: WORK + "words_" + hashlib.sha1(p.encode()).hexdigest()[:12] + ".pt" for p in ("", *prompts)}
        missing = [p for p, f in self.words.items() if not os.path.exists(f)]
        if missing:
            reader = Qwen3ForCausalLM.from_pretrained(MODEL + "/text_encoder", dtype=HALF)
            tokens = AutoTokenizer.from_pretrained(MODEL + "/tokenizer")
            with torch.inference_mode():
                for p in missing:
                    torch.save(Klein._get_qwen3_prompt_embeds(reader, tokens, p).clone(), self.words[p])
            del reader, tokens
            gc.collect()
        self.net = Flux2Transformer2DModel.from_pretrained(MODEL + "/transformer", torch_dtype=HALF).eval()
        self.vae = AutoencoderKLFlux2.from_pretrained(MODEL + "/vae", torch_dtype=torch.float32).eval()
        self.mean = self.vae.bn.running_mean.view(1, -1, 1, 1)
        self.std = torch.sqrt(self.vae.bn.running_var.view(1, -1, 1, 1) + self.vae.config.batch_norm_eps)

    def encode(self, x):
        with torch.autocast("cpu", HALF):
            z = self.vae.encode(x).latent_dist.mode()
        return (Klein._patchify_latents(z.float()) - self.mean) / self.std

    def decode(self, z):
        with torch.autocast("cpu", HALF):
            x = self.vae.decode(Klein._unpatchify_latents(z * self.std + self.mean), return_dict=False)[0]
        x = (x[0].float().permute(1, 2, 0).numpy() + 1) * 127.5
        return Image.fromarray(x.clip(0, 255).round().astype(np.uint8))

    @torch.inference_mode()
    def paint(self, out, prompt, size, times, start, strong, strong_for, seed, like=None, mask=None):
        """Repaints the picture `start`. times: noise levels from first to last. strong: how closely to follow the words,
        for the first part (strong_for) of the steps. like: a picture to take after. mask: white may change."""
        n = size // 16
        words, none = (torch.load(self.words[p]) for p in (prompt, ""))
        word_ids = Klein._prepare_text_ids(words)
        noise = torch.randn((1, 128, n, n), generator=torch.Generator().manual_seed(seed))
        ids = Klein._prepare_latent_ids(noise)
        noise = Klein._pack_latents(noise)
        x0 = Klein._pack_latents(self.encode(load(start, size)))
        x = (1 - times[0]) * x0 + times[0] * noise
        extra, all_ids = None, ids
        if like:
            z = self.encode(load(like))
            extra = Klein._pack_latents(z)
            all_ids = torch.cat([ids, Klein._prepare_image_ids([z])], 1)
        if mask:
            m = Image.open(WORK + mask).convert("L").resize((n, n), Image.BOX)
            mask = torch.from_numpy(np.asarray(m).astype(np.float32) / 255).reshape(1, -1, 1)

        def speed(words, t):
            q = x if extra is None else torch.cat([x, extra], 1)
            v = self.net(
                hidden_states=q.to(HALF),
                timestep=torch.tensor([t]).to(HALF),
                guidance=None,
                encoder_hidden_states=words,
                txt_ids=word_ids,
                img_ids=all_ids,
                return_dict=False,
            )[0]
            return v[:, : x.shape[1]].float()

        for i, (t, after) in enumerate(zip(times, times[1:])):
            v = speed(words, t)
            if i < strong_for * (len(times) - 1):
                u = speed(none, t)
                v = u + strong * (v - u)
            x = x + (after - t) * v
            if mask is not None:
                x = mask * x + (1 - mask) * ((1 - after) * x0 + after * noise)
        self.decode(Klein._unpack_latents_with_ids(x, ids, n, n)).save(WORK + out)
        print("painted", out, flush=True)
