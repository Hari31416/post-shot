import {
  getOutputMode,
  OUTPUT_MODES,
  setOutputMode,
  type OutputMode,
} from "../../utils/settings";

const fieldset = document.querySelector("fieldset")!;

for (const { value, label } of OUTPUT_MODES) {
  const row = document.createElement("label");
  const input = document.createElement("input");
  input.type = "radio";
  input.name = "mode";
  input.value = value;
  row.append(input, label);
  fieldset.append(row);
}

const inputs = fieldset.querySelectorAll<HTMLInputElement>("input");

getOutputMode().then((mode) => {
  inputs.forEach((i) => (i.checked = i.value === mode));
});

// Saves on change, so there is no save button to forget.
fieldset.addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  setOutputMode(input.value as OutputMode).catch((err) =>
    console.error("[post-shot] could not save settings", err),
  );
});
