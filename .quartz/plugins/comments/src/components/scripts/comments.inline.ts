const changeTheme = (e: Event) => {
  const theme = (e as CustomEvent).detail.theme;
  const iframe = document.querySelector("iframe.giscus-frame") as HTMLIFrameElement;
  if (!iframe) {
    return;
  }

  if (!iframe.contentWindow) {
    return;
  }

  iframe.contentWindow.postMessage(
    {
      giscus: {
        setConfig: {
          theme: getThemeUrl(getThemeName(theme)),
        },
      },
    },
    "https://giscus.app",
  );
};

const getThemeName = (theme: string) => {
  if (theme !== "dark" && theme !== "light") {
    return theme;
  }
  const giscusContainer = document.querySelector(".giscus") as GiscusElement;
  if (!giscusContainer) {
    return theme;
  }
  const darkGiscus = giscusContainer.dataset.darkTheme ?? "dark";
  const lightGiscus = giscusContainer.dataset.lightTheme ?? "light";
  return theme === "dark" ? darkGiscus : lightGiscus;
};

const getThemeUrl = (theme: string) => {
  const giscusContainer = document.querySelector(".giscus") as GiscusElement;
  if (!giscusContainer) {
    return `https://giscus.app/themes/${theme}.css`;
  }
  return `${giscusContainer.dataset.themeUrl ?? "https://giscus.app/themes"}/${theme}.css`;
};

type GiscusElement = Omit<HTMLElement, "dataset"> & {
  dataset: DOMStringMap & {
    repo: `${string}/${string}`;
    repoId: string;
    category: string;
    categoryId: string;
    themeUrl: string;
    lightTheme: string;
    darkTheme: string;
    mapping: "url" | "title" | "og:title" | "specific" | "number" | "pathname";
    strict: string;
    reactionsEnabled: string;
    inputPosition: "top" | "bottom";
    lang: string;
  };
};

const cleanup: (() => void)[] = [];

const addCleanup = (fn: () => void) => {
  cleanup.push(fn);
};

if (typeof document !== "undefined") {
  let giscusTimeout: ReturnType<typeof setTimeout> | null = null;

  const injectGiscus = () => {
    const giscusContainer = document.querySelector(".giscus") as GiscusElement;
    if (!giscusContainer) return;
    if (giscusContainer.querySelector("iframe.giscus-frame")) return;
    if (giscusContainer.querySelector('script[src*="giscus.app"]')) return;

    const giscusScript = document.createElement("script");
    giscusScript.src = "https://giscus.app/client.js";
    giscusScript.async = true;
    giscusScript.crossOrigin = "anonymous";
    giscusScript.setAttribute("data-loading", "lazy");
    giscusScript.setAttribute("data-emit-metadata", "0");
    giscusScript.setAttribute("data-repo", giscusContainer.dataset.repo);
    giscusScript.setAttribute("data-repo-id", giscusContainer.dataset.repoId);
    giscusScript.setAttribute("data-category", giscusContainer.dataset.category);
    giscusScript.setAttribute("data-category-id", giscusContainer.dataset.categoryId);
    // 英文网址沿用原 pathname 对应的中文讨论标题。
    const legacy = document.body.dataset.publicSlug && document.body.dataset.slug;
    if (legacy && giscusContainer.dataset.mapping === "pathname") {
      giscusScript.setAttribute("data-mapping", "specific");
      giscusScript.setAttribute("data-term", legacy);
    } else {
      giscusScript.setAttribute("data-mapping", giscusContainer.dataset.mapping);
    }
    giscusScript.setAttribute("data-strict", giscusContainer.dataset.strict);
    giscusScript.setAttribute("data-reactions-enabled", giscusContainer.dataset.reactionsEnabled);
    giscusScript.setAttribute("data-input-position", giscusContainer.dataset.inputPosition);
    giscusScript.setAttribute("data-lang", giscusContainer.dataset.lang);
    const theme = document.documentElement.getAttribute("saved-theme");
    if (theme) {
      giscusScript.setAttribute("data-theme", getThemeUrl(getThemeName(theme)));
    }

    giscusContainer.appendChild(giscusScript);

    const themeChangeHandler = changeTheme;
    document.addEventListener("themechange", themeChangeHandler);
    addCleanup(() => document.removeEventListener("themechange", themeChangeHandler));
  };

  const setupComments = () => {
    cleanup.forEach((fn) => fn());
    cleanup.length = 0;

    if (giscusTimeout) { clearTimeout(giscusTimeout); giscusTimeout = null; }

    const slug = document.body.getAttribute("data-slug");
    if (slug === "index") return;

    const giscusContainer = document.querySelector(".giscus") as GiscusElement;
    if (!giscusContainer) {
      return;
    }
    if (giscusContainer.querySelector("iframe.giscus-frame")) {
      return;
    }

    // 懒加载：滚动到评论区附近才注入 giscus client.js，
    // 避免切页 / 首屏每次都请求 giscus.app 拖慢加载；
    // 进入评论区可视范围即自动加载，无需用户点击
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect();
            injectGiscus();
          }
        },
        { rootMargin: "600px 0px" },
      );
      observer.observe(giscusContainer);
      addCleanup(() => observer.disconnect());
    } else {
      injectGiscus();
    }
  };

  document.addEventListener("nav", setupComments);
  document.addEventListener("render", setupComments);
}
