"use client";

export default function PageError({ reset }: { reset: () => void }) {
  return (
    <main className="wrap page-intro">
      <h1>Algo não funcionou.</h1>
      <p className="lead">O problema foi nosso. Tente mais uma vez.</p>
      <p className="actions"><button className="button" onClick={reset}>Tentar de novo</button></p>
    </main>
  );
}
