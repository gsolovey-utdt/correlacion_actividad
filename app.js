let scatterChart;
let currentData = [];

const GROUP_COLORS = {
  baja: "#1f78b4",
  media: "#33a02c",
  alta: "#e34a33"
};

function randn() {
  const u1 = Math.max(Math.random(), Number.EPSILON);
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function correlation(x, y) {
  const n = x.length;
  if (n < 2) return 0;

  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;

  let cov = 0;
  let varX = 0;
  let varY = 0;

  for (let i = 0; i < n; i += 1) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }

  const denom = Math.sqrt(varX * varY);
  return denom === 0 ? 0 : cov / denom;
}

function linearFit(points) {
  if (points.length < 2) return [];

  const x = points.map((p) => p.x);
  const y = points.map((p) => p.y);
  const n = x.length;

  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let den = 0;

  for (let i = 0; i < n; i += 1) {
    const dx = x[i] - mx;
    num += dx * (y[i] - my);
    den += dx * dx;
  }

  const slope = den === 0 ? 0 : num / den;
  const intercept = my - slope * mx;

  const minX = Math.min(...x);
  const maxX = Math.max(...x);

  return [
    { x: minX, y: intercept + slope * minX },
    { x: maxX, y: intercept + slope * maxX }
  ];
}

function formatR(value) {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0.00" : rounded.toFixed(2);
}

function generateStudents(n, confoundLevel) {
  const strengthMap = {
    low: { sleepGap: 0.45, gradeGap: 0.9 },
    medium: { sleepGap: 0.8, gradeGap: 1.4 },
    high: { sleepGap: 1.2, gradeGap: 2.0 }
  };

  const params = strengthMap[confoundLevel] || strengthMap.medium;
  const groups = ["baja", "media", "alta"];
  const students = [];

  for (let i = 0; i < n; i += 1) {
    const g = groups[Math.floor(Math.random() * groups.length)];
    const idx = g === "baja" ? -1 : g === "media" ? 0 : 1;

    // Organización afecta a ambas variables, pero dentro de cada nivel
    // sueño y nota se generan de forma independiente.
    const sleep = clamp(7 + params.sleepGap * idx + 0.65 * randn(), 4, 10);
    const grade = clamp(6.3 + params.gradeGap * idx + 0.85 * randn(), 1, 10);

    students.push({ group: g, sleep, grade });
  }

  return students;
}

function buildChartConfig() {
  return {
    type: "scatter",
    data: {
      datasets: [
        {
          type: "scatter",
          label: "Estudiantes",
          data: [],
          pointRadius: 3,
          pointHoverRadius: 4,
          pointBorderWidth: 0,
          pointBackgroundColor: "#1f78b4"
        },
        {
          type: "line",
          label: "Ajuste general",
          data: [],
          parsing: false,
          pointRadius: 0,
          borderColor: "#111111",
          borderWidth: 2,
          borderDash: [8, 6],
          hidden: false,
          showLine: true
        },
        {
          type: "line",
          label: "Ajuste baja",
          data: [],
          parsing: false,
          pointRadius: 0,
          borderColor: GROUP_COLORS.baja,
          borderWidth: 2,
          borderDash: [5, 4],
          hidden: true,
          showLine: true
        },
        {
          type: "line",
          label: "Ajuste media",
          data: [],
          parsing: false,
          pointRadius: 0,
          borderColor: GROUP_COLORS.media,
          borderWidth: 2,
          borderDash: [5, 4],
          hidden: true,
          showLine: true
        },
        {
          type: "line",
          label: "Ajuste alta",
          data: [],
          parsing: false,
          pointRadius: 0,
          borderColor: GROUP_COLORS.alta,
          borderWidth: 2,
          borderDash: [5, 4],
          hidden: true,
          showLine: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label(context) {
              if (context.dataset.type !== "scatter") {
                return context.dataset.label;
              }
              const raw = context.raw;
              return `sueño=${raw.x.toFixed(2)}, nota=${raw.y.toFixed(2)}, org=${raw.g}`;
            }
          }
        }
      },
      scales: {
        x: {
          min: 4,
          max: 10,
          title: { display: true, text: "Horas de sueño", color: "#333333" },
          ticks: { color: "#333333" },
          grid: { color: "#eeeeee" }
        },
        y: {
          min: 1,
          max: 10,
          title: { display: true, text: "Nota final", color: "#333333" },
          ticks: { color: "#333333" },
          grid: { color: "#eeeeee" }
        }
      }
    }
  };
}

function regenerateData() {
  const n = Number(document.getElementById("sample-size").value);
  const confoundLevel = document.getElementById("confound-strength").value;

  currentData = generateStudents(n, confoundLevel);
  document.getElementById("sample-size-value").textContent = String(n);
}

function updatePointSizeLabel() {
  const pointSize = Number(document.getElementById("point-size").value);
  document.getElementById("point-size-value").textContent = String(pointSize);
}

function subgroupPoints(group) {
  return currentData
    .filter((s) => s.group === group)
    .map((s) => ({ x: s.sleep, y: s.grade, g: s.group }));
}

function subgroupCorrelation(group) {
  const subset = currentData.filter((s) => s.group === group);
  if (subset.length < 3) return 0;
  return correlation(
    subset.map((s) => s.sleep),
    subset.map((s) => s.grade)
  );
}

function render() {
  const showGroups = document.getElementById("show-groups").checked;
  const showLevelFits = document.getElementById("show-level-fits").checked;
  const showGeneralFit = document.getElementById("show-line").checked;
  const pointSize = Number(document.getElementById("point-size").value);

  const effectiveGroups = showGroups || showLevelFits;

  const points = currentData.map((s) => ({ x: s.sleep, y: s.grade, g: s.group }));
  const pointColors = currentData.map((s) =>
    effectiveGroups ? GROUP_COLORS[s.group] : "#1f78b4"
  );

  scatterChart.data.datasets[0].data = points;
  scatterChart.data.datasets[0].pointBackgroundColor = pointColors;
  scatterChart.data.datasets[0].pointRadius = pointSize;
  scatterChart.data.datasets[0].pointHoverRadius = pointSize + 1;

  if (showGeneralFit) {
    scatterChart.data.datasets[1].data = linearFit(points);
    scatterChart.data.datasets[1].hidden = false;
  } else {
    scatterChart.data.datasets[1].data = [];
    scatterChart.data.datasets[1].hidden = true;
  }

  const baja = subgroupPoints("baja");
  const media = subgroupPoints("media");
  const alta = subgroupPoints("alta");

  const fitDatasets = [
    { idx: 2, points: baja },
    { idx: 3, points: media },
    { idx: 4, points: alta }
  ];

  fitDatasets.forEach((entry) => {
    if (showLevelFits) {
      scatterChart.data.datasets[entry.idx].data = linearFit(entry.points);
      scatterChart.data.datasets[entry.idx].hidden = false;
    } else {
      scatterChart.data.datasets[entry.idx].data = [];
      scatterChart.data.datasets[entry.idx].hidden = true;
    }
  });

  document.getElementById("chart-subtitle").textContent = showLevelFits
    ? "Ajuste dentro de cada nivel de organización (controlando por organización)"
    : "Vista general";

  const rTotal = correlation(
    currentData.map((s) => s.sleep),
    currentData.map((s) => s.grade)
  );
  const rBaja = subgroupCorrelation("baja");
  const rMedia = subgroupCorrelation("media");
  const rAlta = subgroupCorrelation("alta");
  const rWithin = (rBaja + rMedia + rAlta) / 3;

  document.getElementById("metric-total").textContent =
    `r total (sueño, nota): ${formatR(rTotal)}`;
  document.getElementById("metric-within").textContent =
    `r promedio dentro de nivel: ${formatR(rWithin)}`;
  document.getElementById("metric-groups").textContent =
    `r por grupo (baja/media/alta): ${formatR(rBaja)} / ${formatR(rMedia)} / ${formatR(rAlta)}`;

  scatterChart.update();
}

document.addEventListener("DOMContentLoaded", () => {
  const pointSizeInput = document.getElementById("point-size");
  const defaultPointSize = window.innerWidth <= 768 ? 4 : 3;
  pointSizeInput.value = String(defaultPointSize);
  updatePointSizeLabel();

  scatterChart = new Chart(
    document.getElementById("scatter-chart"),
    buildChartConfig()
  );

  regenerateData();
  render();

  document.getElementById("sample-size").addEventListener("input", () => {
    regenerateData();
    render();
  });

  document.getElementById("confound-strength").addEventListener("change", () => {
    regenerateData();
    render();
  });

  document.getElementById("show-groups").addEventListener("change", render);
  document.getElementById("show-level-fits").addEventListener("change", render);
  document.getElementById("show-line").addEventListener("change", render);
  document.getElementById("point-size").addEventListener("input", () => {
    updatePointSizeLabel();
    render();
  });

  document.getElementById("regen-btn").addEventListener("click", () => {
    regenerateData();
    render();
  });
});
