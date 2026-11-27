---
title: "Quizy — sprawdź swoją wiedzę"
description: "Krótkie quizy sportowe, o Łodzi i wydarzeniach. Nowe quizy dodajemy regularnie."
format: html
---

<div class="quiz-box">
  <h2>Quiz 1: Sport i Łódź</h2>
  <p class="quiz-note">Zaznacz odpowiedzi i kliknij „Sprawdź", aby zobaczyć wynik.</p>

  <form id="quiz-form">
    <div class="quiz-q">
      <p><strong>1. W jakim mieście rozgrywany jest mecz derbowy Widzew — ŁKS?</strong></p>
      <label><input type="radio" name="q1" value="a"> Warszawa</label>
      <label><input type="radio" name="q1" value="b"> Łódź</label>
      <label><input type="radio" name="q1" value="c"> Kraków</label>
    </div>

    <div class="quiz-q">
      <p><strong>2. Ile czasu trwa standardowy mecz piłki nożnej (bez dogrywki)?</strong></p>
      <label><input type="radio" name="q2" value="a"> 60 minut</label>
      <label><input type="radio" name="q2" value="b"> 90 minut</label>
      <label><input type="radio" name="q2" value="c"> 120 minut</label>
    </div>

    <div class="quiz-q">
      <p><strong>3. Które miasto jest stolicą województwa łódzkiego?</strong></p>
      <label><input type="radio" name="q3" value="a"> Łódź</label>
      <label><input type="radio" name="q3" value="b"> Piotrków Trybunalski</label>
      <label><input type="radio" name="q3" value="c"> Skierniewice</label>
    </div>

    <button type="button" id="quiz-check" class="btn btn-accent">Sprawdź</button>
    <p id="quiz-result" class="quiz-result"></p>
  </form>
</div>

<script>
(function () {
  const answers = { q1: "b", q2: "b", q3: "a" };
  document.getElementById("quiz-check").addEventListener("click", function () {
    let score = 0, total = 0;
    Object.keys(answers).forEach(function (k) {
      total++;
      const sel = document.querySelector('input[name="' + k + '"]:checked');
      if (sel && sel.value === answers[k]) score++;
    });
    const res = document.getElementById("quiz-result");
    res.textContent = "Wynik: " + score + " / " + total + (score === total ? " — brawo!" : " — spróbuj jeszcze raz.");
  });
})();
</script>

<p class="quiz-note">Masz pomysł na quiz? Napisz do redakcji: <a href="mailto:redakcja.flashmedia@icloud.com">redakcja.flashmedia@icloud.com</a>.</p>
