"use client";
import { useParams } from "next/navigation";

const TEXT = {
  pt: ["Algo não funcionou.", "O problema foi nosso. Tente mais uma vez.", "Tentar de novo"],
  en: ["Something did not work.", "The problem is on our side. Please try once more.", "Try again"],
  es: ["Algo no funcionó.", "El problema fue nuestro. Inténtalo una vez más.", "Intentar de nuevo"],
};
export default function PageError({ reset }: { reset: () => void }) {
  const { lang } = useParams<{ lang: string }>();
  const [title, lead, again] = TEXT[lang as "pt"] ?? TEXT.pt;
  return (
    <main className="wrap page-intro">
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      <p className="actions"><button className="button" onClick={reset}>{again}</button><a className="link" href="tel:+19784179798">978-417-9798</a></p>
    </main>
  );
}
