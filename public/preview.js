// Local simulation of the ABAP excerpt. No runtime, storage or network.
const form = document.querySelector("#greeting");
const input = form.querySelector("input");
const output = form.querySelector("output");

form.addEventListener("input", () => {
  output.value = output.defaultValue;
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  output.value = `Hello, ${input.value.trim() || "World"}!`;
});
form.hidden = false;
