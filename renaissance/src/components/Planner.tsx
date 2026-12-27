"use client";
import { useState } from "react";
import type { Dictionary } from "@/i18n/pt";
import type { Shown, ShownQuestion, Topic, Contact } from "@/lib/facts";
import { orderQuestions, usefulTopics } from "@/lib/planner";
import { Flag } from "./Flag";

/** Choices live only in this component: not stored, not sent, not in the URL. */
export function Planner({ questions, contact, t, call }: { questions: ShownQuestion[]; contact: Shown<Contact>; t: Dictionary["planner"]; call: string }) {
  const [chosen, setChosen] = useState<Topic[]>([]);
  const topics = usefulTopics(questions, contact.value !== null || contact.unconfirmed);
  const toggle = (id: Topic) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  return (
    <section className="planner" aria-labelledby="t-perguntas">
      <div className="wrap planner-grid">
        <div className="planner-ask">
          <h2 id="t-perguntas">{t.title}</h2>
          {topics.length > 0 ? (
            <fieldset>
              <legend>{t.legend}</legend>
              {topics.map((id) => (
                <label key={id} className="choice">
                  <input type="checkbox" autoComplete="off" checked={chosen.includes(id)} onChange={() => toggle(id)} />
                  <span>{t.topics[id]}</span>
                </label>
              ))}
              <p className="privacy">{t.privacy}</p>
            </fieldset>
          ) : null}
        </div>
        <div className="answers">
          {chosen.includes("conhecer") ? (
            <div className="answer">
              <h3>{t.meet}</h3>
              {contact.value ? <p><a className="link" href={contact.value.href}>{call.replace("{phone}", contact.value.phone)}</a></p> : null}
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
