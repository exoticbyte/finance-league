// Charts are drawn to fit their box, so they need drawing again when it changes size.
let charts = [];

export const redrawOnResize = (draw) => charts.push(draw);

/** Forgets the charts of the page being left. */
export const clearCharts = () => {
  charts = [];
};

export const watchSize = (element) =>
  new ResizeObserver(() => charts.forEach((draw) => draw())).observe(element);
