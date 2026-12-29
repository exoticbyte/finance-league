import { teamColors } from "../../lib/color.js";
import { externalLink, find, findAll, scrollBehavior } from "../../lib/dom.js";
import { html } from "../../lib/html.js";

// The timeline: a company's chapters side by side in order, with every year on the rail below.
/** What kind of moment a chapter is: [name, drawing] */
const CHAPTER_KINDS = {
  founding: [
    "Founding",
    "M20 180V96a80 80 0 01160 0v84M52 180V98a48 48 0 0196 0v82M4 180h192M88 20l12-14 12 14v30H88z",
  ],
  deal: [
    "Deal",
    "M18 40l52-22 52 22v52c0 40-26 62-52 74-26-12-52-34-52-74zM78 62l52-22 52 22v52c0 40-26 62-52 74-26-12-52-34-52-74z",
  ],
  listing: [
    "Public Markets",
    "M100 18a14 14 0 0114 14c30 8 44 32 44 62v36l18 24H24l18-24V94c0-30 14-54 44-62a14 14 0 0114-14zM76 154a24 24 0 0048 0M176 50c10 12 14 26 14 42M24 50C14 62 10 76 10 92",
  ],
  crisis: ["Setback", "M10 40l34 18 26-14 30 44 22-10 24 62 18-8 26 50M190 146v36h-36M10 182h110"],
  leader: [
    "Leadership",
    "M66 20l-46 26 16 40 22-10v104h84V76l22 10 16-40-46-26c-8 16-60 16-68 0zM84 110l16-12v52M82 150h36",
  ],
  breakthrough: [
    "Milestone",
    "M100 60a40 40 0 100 80 40 40 0 000-80zM100 8v30M100 162v30M8 100h30M162 100h30M35 35l21 21M144 144l21 21M165 35l-21 21M56 144l-21 21",
  ],
  milestone: ["Milestone", "M56 190V14M56 22c40-20 60 20 112 0v72c-52 20-72-20-112 0M30 190h52"],
};

const chapterCard = ({ kind, year, title, text, isDefining, source }, index, count) => {
  const [kindName, drawing] = CHAPTER_KINDS[kind];
  const depth = count > 1 ? (index / (count - 1)).toFixed(2) : 1;
  return html`<li style="--chapter-depth:${depth}" ${index ? "" : html`class="on"`}>
    <svg viewBox="0 0 200 200" aria-hidden="true"><path pathLength="1" d="${drawing}" /></svg>
    <p class="chapter-kind"><span>${kindName}</span>${isDefining ? html`<em>Key Event</em>` : ""}</p>
    <b class="display chapter-year">${year}</b>
    <div>
      <h3 class="display">${title}</h3>
      <p>${text}</p>
      ${source ? html` <small class="chapter-source">${externalLink(source.url, source.name)}</small>` : ""}
    </div>
  </li>`;
};

export const storyStage = (team) => {
  const chapters = team.story;
  return html`<section class="story" style="${teamColors(team)}" aria-label="Timeline">
    <ol class="story-chapters" id="story-chapters" tabindex="0" aria-label="Chapters">
      ${chapters.map((chapter, index) => chapterCard(chapter, index, chapters.length))}
    </ol>
    <div class="story-controls">
      <button data-chapter-step="-1" aria-label="Previous chapter" disabled>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6" /></svg>
      </button>
      <ol class="story-rail" style="--count:${chapters.length}">
        ${chapters.map(
          ({ year, title }, index) =>
            html`<li>
              <button
                data-chapter="${index}"
                ${index ? "" : html`aria-current="true"`}
                aria-label="${year}, ${title}"
              >
                <u></u>${year}
              </button>
            </li>`,
        )}
      </ol>
      <button data-chapter-step="1" aria-label="Next chapter">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" /></svg>
      </button>
    </div>
  </section>`;
};

// ---- Moving through it ----

const SCROLL_REST = 70;
let current = 0;

const showChapter = (index) => {
  current = index;
  const dots = findAll("[data-chapter]");
  findAll("#story-chapters > li").forEach((card, position) =>
    card.classList.toggle("on", position === index),
  );
  dots.forEach((dot, position) => {
    if (position === index) dot.setAttribute("aria-current", "true");
    else dot.removeAttribute("aria-current");
    dot.classList.toggle("was", position < index);
  });
  find(".story-rail").style.setProperty("--reached", index / Math.max(1, dots.length - 1));
  find('[data-chapter-step="-1"]').disabled = index === 0;
  find('[data-chapter-step="1"]').disabled = index === dots.length - 1;
};

const goToChapter = (target) => {
  const list = find("#story-chapters");
  const index = Math.max(0, Math.min(list.children.length - 1, target));
  list.scrollTo({ left: index * list.clientWidth, behavior: scrollBehavior() });
  showChapter(index);
};

/** Swiping the list moves the timeline too. */
export const mountStory = () => {
  const list = find("#story-chapters");
  if (!list) return;
  current = 0;
  let restTimer = 0;
  const followScroll = () => {
    const index = Math.round(list.scrollLeft / list.clientWidth);
    if (index !== current && list.children[index]) showChapter(index);
  };
  list.addEventListener(
    "scroll",
    () => {
      clearTimeout(restTimer);
      restTimer = setTimeout(followScroll, SCROLL_REST);
    },
    { passive: true },
  );
  list.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    goToChapter(current + step);
  });
};

export const storyClicks = {
  "[data-chapter-step]": (button) => goToChapter(current + Number(button.dataset.chapterStep)),
  "[data-chapter]": (button) => goToChapter(Number(button.dataset.chapter)),
};
