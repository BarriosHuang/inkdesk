var CONDITIONS = {
  0: "晴", 1: "大部晴", 2: "多云", 3: "阴", 45: "雾", 48: "雾",
  51: "毛毛雨", 53: "毛毛雨", 55: "毛毛雨", 61: "小雨", 63: "雨", 65: "大雨",
  71: "小雪", 73: "雪", 75: "大雪", 80: "阵雨", 81: "阵雨", 82: "强阵雨",
  95: "雷雨", 96: "雷雨", 99: "雷雨"
};

var SAMPLE = {
  source: "sample",
  place: "武汉",
  temp: 5,
  condition: "阴",
  low: 1,
  high: 6,
  feelsLike: 2,
  wind: "北风 1 级",
  sentence: "上午多云，下午转阴。",
  hours: [
    { label: "08", temp: 1 },
    { label: "11", temp: 4 },
    { label: "14", temp: 6 },
    { label: "17", temp: 6 },
    { label: "20", temp: 4 }
  ],
  work: ["上午把要发出去的事收成一件", "下午只留一个还没做完的决定", "晚上不把工作留在这一页"],
  news: ["接口接上之前，这里是四条示例", "每条只留一行", "不放图片", "失败时页面保持上次的内容"],
  art: { title: "倒牛奶的女仆", artist: "维米尔", year: "1658", line: "光从左边来，屋子里没有第二个人。" }
};

function round(value) {
  if (value == null || value !== value) return null;
  return Math.round(Number(value));
}

function windText(speed, direction) {
  if (speed == null) return "";
  var names = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
  var name = direction == null ? "" : names[Math.floor((Number(direction) + 22.5) / 45) % 8];
  var bounds = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
  var level = 12;
  var i;
  for (i = 0; i < bounds.length; i++) {
    if (Number(speed) < bounds[i]) {
      level = i;
      break;
    }
  }
  if (level === 0) return "无风";
  return name + "风 " + level + " 级";
}

function at(list, index) {
  return list && index < list.length ? list[index] : null;
}

export async function onRequest() {
  var url = "https://api.open-meteo.com/v1/forecast?latitude=30.5928&longitude=114.3055"
    + "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m"
    + "&hourly=temperature_2m,weather_code"
    + "&daily=weather_code,temperature_2m_max,temperature_2m_min"
    + "&timezone=Asia%2FShanghai&forecast_days=2";
  try {
    var response = await fetch(url);
    if (!response.ok) throw new Error("weather");
    var payload = await response.json();
    var current = payload.current || {};
    var hourly = payload.hourly || {};
    var daily = payload.daily || {};
    var today = (daily.time && daily.time[0]) || "";
    var times = hourly.time || [];
    var temps = hourly.temperature_2m || [];
    var codes = hourly.weather_code || [];
    var hours = [];
    var periods = [];
    var stamps = ["T08:00", "T11:00", "T14:00", "T17:00", "T20:00"];
    var periodStamps = [["上午", "T09:00"], ["下午", "T15:00"], ["晚上", "T21:00"]];
    var s, p, n;
    for (s = 0; s < stamps.length; s++) {
      for (n = 0; n < times.length; n++) {
        if (String(times[n]).indexOf(today) === 0 && String(times[n]).indexOf(stamps[s]) !== -1) {
          hours.push({ label: stamps[s].slice(1, 3), temp: round(temps[n]) });
          break;
        }
      }
    }
    for (p = 0; p < periodStamps.length; p++) {
      for (n = 0; n < times.length; n++) {
        if (String(times[n]).indexOf(today) === 0 && String(times[n]).indexOf(periodStamps[p][1]) !== -1) {
          periods.push({ label: periodStamps[p][0], condition: CONDITIONS[codes[n]] || "" });
          break;
        }
      }
    }
    var low = round(at(daily.temperature_2m_min, 0));
    var high = round(at(daily.temperature_2m_max, 0));
    var sentence = "";
    if (periods.length === 3) {
      if (periods[0].condition && periods[0].condition === periods[1].condition && periods[1].condition === periods[2].condition) {
        sentence = "全天" + periods[0].condition + "，" + low + "° 到 " + high + "°。";
      } else {
        sentence = periods[0].label + periods[0].condition + "，" + periods[1].label + "转" + periods[1].condition + "。";
      }
    }
    var body = {
      source: "live",
      place: "武汉",
      temp: round(current.temperature_2m),
      condition: CONDITIONS[current.weather_code] || "",
      low: low,
      high: high,
      feelsLike: round(current.apparent_temperature),
      wind: windText(current.wind_speed_10m, current.wind_direction_10m),
      sentence: sentence,
      hours: hours,
      work: SAMPLE.work,
      news: SAMPLE.news,
      art: SAMPLE.art
    };
    return new Response(JSON.stringify(body), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=300"
      }
    });
  } catch (err) {
    return new Response("unavailable", { status: 503 });
  }
}
