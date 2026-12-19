function toggleCallout(this: HTMLElement) {
  const outerBlock = this.parentElement!;
  outerBlock.classList.toggle("is-collapsed");
  const content = outerBlock.getElementsByClassName("callout-content")[0] as HTMLElement;
  if (!content) return;
  const collapsed = outerBlock.classList.contains("is-collapsed");
  this.setAttribute("aria-expanded", collapsed ? "false" : "true");
  content.style.gridTemplateRows = collapsed ? "0fr" : "1fr";
}

function toggleCalloutByKeyboard(this: HTMLElement, e: KeyboardEvent) {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  toggleCallout.call(this);
}

function setupCallout() {
  const collapsible = document.getElementsByClassName(
    `callout is-collapsible`,
  ) as HTMLCollectionOf<HTMLElement>;
  for (const div of collapsible) {
    const title = div.getElementsByClassName("callout-title")[0] as HTMLElement;
    const content = div.getElementsByClassName("callout-content")[0] as HTMLElement;
    if (!title || !content) continue;

    title.addEventListener("click", toggleCallout);
    window.addCleanup(() => title.removeEventListener("click", toggleCallout));

    const collapsed = div.classList.contains("is-collapsed");
    content.style.gridTemplateRows = collapsed ? "0fr" : "1fr";
    title.setAttribute("role", "button");
    title.setAttribute("tabindex", "0");
    title.setAttribute("aria-expanded", collapsed ? "false" : "true");
    title.addEventListener("keydown", toggleCalloutByKeyboard);
    window.addCleanup(() => title.removeEventListener("keydown", toggleCalloutByKeyboard));
  }
}

document.addEventListener("nav", setupCallout);
document.addEventListener("render", setupCallout);
