"use client";
import { useState } from "react";
import type { Shown, ShownQuestion, Topic, Contact } from "@/lib/facts";
import { orderQuestions, usefulTopics } from "@/lib/planner";
import { Flag } from "./Flag";

/** Choices live only in this component: not stored, not sent, not in the URL. */
export function Planner({ questions, contact }: { questions: ShownQuestion[]; contact: Shown<Contact> }) {
  const [chosen, setChosen] = useState<Topic[]>([]);
  const topics = usefulTopics(questions, contact.value !== null || contact.unconfirmed);
  const toggle = (id: Topic) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  return (
    <section className="planner" aria-labelledby="t-perguntas">
      <div className="wrap planner-grid">
        <div className="planner-ask">
          <h2 id="t-perguntas">O que você quer saber antes de vir?</h2>
          {topics.length > 0 ? (
            <fieldset>
              <legend>Marque o que combina com você. As respostas mais úteis sobem para o começo.</legend>
              {topics.map((t) => (
                <label key={t.id} className="choice">
                  <input type="checkbox" checked={chosen.includes(t.id)} onChange={() => toggle(t.id)} />
                  <span>{t.label}</span>
                </label>
              ))}
              <p className="privacy">Suas escolhas ficam só nesta tela. Nada é enviado ou guardado.</p>
            </fieldset>
          ) : null}
        </div>
        <div className="answers">
          {chosen.includes("conhecer") ? (
            <div className="answer">
              <h3>Fale com alguém antes de chegar</h3>
              {contact.value ? <p><a className="link" href={contact.value.href}>{contact.value.label}</a></p> : null}
              <Flag show={contact.unconfirmed} need="WhatsApp ou telefone que alguém acompanha" />
            </div>
          ) : null}
          {orderQuestions(questions, chosen).map((q) => (
            <div className="answer" key={q.id}>
              <h3>{q.question}</h3>
              {q.answer ? <p>{q.answer}</p> : null}
              <Flag show={q.unconfirmed} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
