import { getFullSlug } from "../util/path";

const checkboxId = (el: HTMLInputElement, index: number) => {
  const taskText =
    el.closest("li")?.textContent?.replace(/\s+/g, " ").trim() || `checkbox-${index}`;
  return `${getFullSlug(window)}-checkbox-${encodeURIComponent(taskText)}`;
};

const setupCheckboxes = () => {
  const checkboxes = document.querySelectorAll(
    "input.checkbox-toggle",
  ) as NodeListOf<HTMLInputElement>;
  checkboxes.forEach((el, index) => {
    const elId = checkboxId(el, index);
    const legacyId = `${getFullSlug(window)}-checkbox-${index}`;
    const legacyState = localStorage.getItem(legacyId);
    if (localStorage.getItem(elId) === null && legacyState !== null) {
      localStorage.setItem(elId, legacyState);
      localStorage.removeItem(legacyId);
    }

    const switchState = (e: Event) => {
      const newCheckboxState = (e.target as HTMLInputElement)?.checked ? "true" : "false";
      localStorage.setItem(elId, newCheckboxState);
    };

    el.addEventListener("change", switchState);
    window.addCleanup(() => el.removeEventListener("change", switchState));
    if (localStorage.getItem(elId) === "true") {
      el.checked = true;
    }
  });
};

document.addEventListener("nav", setupCheckboxes);
document.addEventListener("render", setupCheckboxes);
