let simulationData = [];

const $ = (id) => document.getElementById(id);

function num(id) {
  const value = Number($(id).value);
  return Number.isFinite(value) ? value : 0;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function setDefaults() {
  $("setpoint").value = 1.60;
  $("simTime").value = 160;
  $("dt").value = 0.1;
  $("kp").value = 7.5;
  $("ki").value = 0.18;
  $("kd").value = 1.4;
  $("area").value = 1.20;
  $("outCoef").value = 0.42;
  $("flowMax").value = 1.20;
  $("initialLevel").value = 0.35;
  $("disturbEnable").checked = true;
  $("disturbTime").value = 80;
  $("disturbValue").value = 0.18;
}

function applyMode(mode) {
  const modes = {
    smooth: { kp: 5.2, ki: 0.10, kd: 1.8 },
    balanced: { kp: 7.5, ki: 0.18, kd: 1.4 },
    aggressive: { kp: 10.0, ki: 0.26, kd: 0.8 }
  };
  const selected = modes[mode];
  if (!selected) return;
  $("kp").value = selected.kp;
  $("ki").value = selected.ki;
  $("kd").value = selected.kd;
  runSimulation();
}

function runSimulation() {
  const setpoint = Math.max(0, num("setpoint"));
  const simTime = Math.max(1, num("simTime"));
  const dt = Math.max(0.01, num("dt"));
  const area = Math.max(0.1, num("area"));
  const outCoef = Math.max(0, num("outCoef"));
  const flowMax = Math.max(0.1, num("flowMax"));
  const disturbEnabled = $("disturbEnable").checked;
  const disturbTime = num("disturbTime");
  const disturbValue = Math.max(0, num("disturbValue"));

  const kp = num("kp");
  const ki = num("ki");
  const kd = num("kd");

  let level = Math.max(0, num("initialLevel"));
  let integral = 0;
  let lastError = setpoint - level;
  const steps = Math.round(simTime / dt);
  const data = [];

  for (let i = 0; i <= steps; i++) {
    const time = i * dt;
    const error = setpoint - level;
    integral += error * dt;
    const derivative = (error - lastError) / dt;

    let pumpFlow = kp * error + ki * integral + kd * derivative;
    const rawPumpFlow = pumpFlow;
    pumpFlow = clamp(pumpFlow, 0, flowMax);
    if (pumpFlow !== rawPumpFlow) {
      integral -= error * dt;
    }

    const extraOutflow = disturbEnabled && time >= disturbTime ? disturbValue : 0;
    const naturalOutflow = outCoef * Math.sqrt(Math.max(level, 0));
    const totalOutflow = naturalOutflow + extraOutflow;
    const dLevel = (pumpFlow - totalOutflow) / area * dt;
    level = Math.max(0, level + dLevel);

    data.push({
      time,
      setpoint,
      level,
      pumpFlow,
      naturalOutflow,
      totalOutflow,
      error: setpoint - level
    });
    lastError = error;
  }

  simulationData = data;
  const metrics = calculateMetrics(data, setpoint, dt);
  updateMetrics(metrics);
  drawChart($("levelChart"), data, [
    { key: "setpoint", name: "设定液位" },
    { key: "level", name: "实际液位" }
  ]);
  drawChart($("flowChart"), data, [
    { key: "pumpFlow", name: "进水流量" },
    { key: "totalOutflow", name: "出水流量" }
  ]);
  $("analysisText").textContent = buildAnalysis(metrics);
}

function calculateMetrics(data, setpoint, dt) {
  const levels = data.map(item => item.level);
  const errors = data.map(item => item.error);
  const maxLevel = Math.max(...levels);
  const finalLevel = levels[levels.length - 1];
  const overshoot = setpoint === 0 ? 0 : Math.max(0, (maxLevel - setpoint) / setpoint * 100);
  const steadyError = Math.abs(setpoint - finalLevel);
  let iae = 0;
  let ise = 0;
  for (const e of errors) {
    iae += Math.abs(e) * dt;
    ise += e * e * dt;
  }
  const band = Math.max(0.02 * setpoint, 0.01);
  let settlingTime = null;
  for (let i = 0; i < data.length; i++) {
    let stable = true;
    for (let j = i; j < data.length; j++) {
      if (Math.abs(data[j].level - setpoint) > band) {
        stable = false;
        break;
      }
    }
    if (stable) {
      settlingTime = data[i].time;
      break;
    }
  }
  return { overshoot, steadyError, settlingTime, iae, ise };
}

function updateMetrics(m) {
  $("overshoot").textContent = `${m.overshoot.toFixed(2)} %`;
  $("steadyError").textContent = `${m.steadyError.toFixed(3)} m`;
  $("settlingTime").textContent = m.settlingTime === null ? "未稳定" : `${m.settlingTime.toFixed(1)} s`;
  $("iae").textContent = m.iae.toFixed(3);
  $("ise").textContent = m.ise.toFixed(3);
}

function buildAnalysis(m) {
  const text = [];
  if (m.overshoot < 3) {
    text.push("液位超调较小，控制过程较平稳。");
  } else if (m.overshoot < 12) {
    text.push("液位存在一定超调，说明系统响应速度较快但阻尼不足。");
  } else {
    text.push("液位超调偏大，建议减小 Kp 或适当增大 Kd。");
  }
  if (m.steadyError < 0.03) {
    text.push("稳态误差较小，积分环节能够较好地消除静差。");
  } else {
    text.push("稳态误差仍较明显，可适当增大 Ki，但过大会导致振荡。");
  }
  if (m.settlingTime === null) {
    text.push("在当前仿真时长内系统未完全进入稳定误差带。");
  } else {
    text.push(`系统调节时间约为 ${m.settlingTime.toFixed(1)} s。`);
  }
  return text.join("");
}

function drawChart(canvas, data, series) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const margin = { left: 62, right: 28, top: 30, bottom: 48 };
  const plotW = w - margin.left - margin.right;
  const plotH = h - margin.top - margin.bottom;

  const xMin = 0;
  const xMax = data[data.length - 1].time;

  let values = [];
  for (const s of series) {
    values = values.concat(data.map(item => item[s.key]));
  }

  let yMin = Math.min(...values);
  let yMax = Math.max(...values);
  if (Math.abs(yMax - yMin) < 1e-9) {
    yMin -= 1;
    yMax += 1;
  }

  const pad = (yMax - yMin) * 0.15;
  yMin = Math.max(0, yMin - pad);
  yMax += pad;

  const xMap = (x) => margin.left + (x - xMin) / (xMax - xMin) * plotW;
  const yMap = (y) => margin.top + (yMax - y) / (yMax - yMin) * plotH;

  ctx.font = "14px Microsoft YaHei, Arial";
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#e5edf2";
  ctx.fillStyle = "#64748b";

  for (let i = 0; i <= 5; i++) {
    const x = margin.left + i * plotW / 5;
    ctx.beginPath();
    ctx.moveTo(x, margin.top);
    ctx.lineTo(x, margin.top + plotH);
    ctx.stroke();
    ctx.fillText((xMin + i * (xMax - xMin) / 5).toFixed(0), x - 10, h - 18);
  }

  for (let i = 0; i <= 5; i++) {
    const y = margin.top + i * plotH / 5;
    ctx.beginPath();
    ctx.moveTo(margin.left, y);
    ctx.lineTo(margin.left + plotW, y);
    ctx.stroke();
    ctx.fillText((yMax - i * (yMax - yMin) / 5).toFixed(2), 10, y + 5);
  }

  ctx.strokeStyle = "#20323d";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(margin.left, margin.top);
  ctx.lineTo(margin.left, margin.top + plotH);
  ctx.lineTo(margin.left + plotW, margin.top + plotH);
  ctx.stroke();

  const colors = ["#0f766e", "#f97316", "#334155", "#7c3aed"];
  series.forEach((s, index) => {
    ctx.strokeStyle = colors[index % colors.length];
    ctx.lineWidth = 2.6;
    ctx.beginPath();

    data.forEach((item, i) => {
      const x = xMap(item.time);
      const y = yMap(item[s.key]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.stroke();
    ctx.fillStyle = colors[index % colors.length];
    ctx.fillRect(margin.left + 12 + index * 150, 12, 14, 14);
    ctx.fillStyle = "#334155";
    ctx.fillText(s.name, margin.left + 34 + index * 150, 25);
  });

  ctx.fillStyle = "#64748b";
  ctx.fillText("时间 / s", w / 2 - 24, h - 8);
}

function exportData() {
  if (!simulationData.length) {
    runSimulation();
  }
  const lines = ["time,setpoint,level,pumpFlow,naturalOutflow,totalOutflow,error"];
  simulationData.forEach(item => {
    lines.push([
      item.time.toFixed(3),
      item.setpoint.toFixed(3),
      item.level.toFixed(4),
      item.pumpFlow.toFixed(4),
      item.naturalOutflow.toFixed(4),
      item.totalOutflow.toFixed(4),
      item.error.toFixed(4)
    ].join(","));
  });
  const blob = new Blob([lines.join("\\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "tank_level_pid_data.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

document.addEventListener("DOMContentLoaded", () => {
  $("simulateBtn").addEventListener("click", runSimulation);
  $("downloadBtn").addEventListener("click", exportData);
  $("defaultBtn").addEventListener("click", () => {
    setDefaults();
    runSimulation();
  });
  document.querySelectorAll("[data-mode]").forEach(btn => {
    btn.addEventListener("click", () => applyMode(btn.dataset.mode));
  });
  runSimulation();
});
