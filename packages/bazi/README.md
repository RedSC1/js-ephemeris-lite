# bazi-lite

[English](./README.en.md)

面向 JavaScript 和 TypeScript 的八字计算库，支持四柱解读、神煞、起运大运和出生时间反查。
天文、历法与太阳时计算由 `js-ephemeris-lite` 提供，可在浏览器或 Node.js 中使用。

**1.4.0** — 十神、神煞等常量表支持按需打包，排盘和反查接口不变。

## 安装

需要 Node.js 18 或更高版本，或支持 ES modules 的浏览器构建环境。

```sh
npm install bazi-lite js-ephemeris-lite
```

文档对应当前源码；已发布版本的 API 请以随包文档为准。

## 快速开始

```js
import { ZonedTime, describeFourPillars } from 'js-ephemeris-lite';
import { BaziChart, BaziOptions, GENDER, shenShaNames } from 'bazi-lite';

const birth = new ZonedTime({
  year: 2003, month: 3, day: 13,
  hour: 14, minute: 15, second: 0,
  offsetMinutes: 480,
});

const chart = BaziChart.fromZonedTime(
  birth,
  new BaziOptions({ gender: GENDER.MALE }),
);

console.log(describeFourPillars(chart.pillars));
console.log(shenShaNames(chart.getShenSha().day));
console.log(chart.getDaYunTable());
```

`offsetMinutes` 是出生钟表的固定 UTC 偏移，单位为分钟。
性别可省略；计算起运、大运及性别相关神煞时需要提供。

## 读取命盘

`BaziChart` 同时保存四柱、逐柱解释、附加柱和排盘采用的时间口径：

```js
import {
  TEN_GOD_NAMES,
  LIFE_STAGE_NAMES,
  collectChartRelations,
  shenShaNames,
  unpackPillar,
} from 'bazi-lite';

for (const column of chart.columns) {
  console.log({
    pillar: column.name,
    tenGod: TEN_GOD_NAMES[column.visibleTenGod],
    hiddenTenGods: column.hiddenTenGods.map((id) => TEN_GOD_NAMES[id]),
    lifeStage: LIFE_STAGE_NAMES[column.lifeStage],
    nayinId: column.nayinId,
  });
}

console.log(unpackPillar(chart.extraPillars.mingGong).name);
console.log(shenShaNames(chart.getShenSha().day));
console.log(collectChartRelations(chart));
console.log(chart.birthClockTime, chart.birthChartTime, chart.birthJdUT1);
```

`birthClockTime` 是用户输入的钟表，`birthChartTime` 是实际用于定日柱和时柱的
民用／平太阳／真太阳钟面，`birthJdUT1` 是不随钟表修正改变的物理瞬间。
旧名 `birthCivilTime` 暂作兼容别名。

已知的公历日或农历日不包含出生时辰，需单独传入时间：

```js
const fromSolar = BaziChart.fromSolarDay(
  { year: 2003, month: 3, day: 13 },
  { hour: 14, minute: 15 },
  chart.options,
);
const fromLunar = BaziChart.fromLunarDay(
  { year: 2003, month: 2, day: 11, isLeap: false },
  { hour: 14, minute: 15 },
  chart.options,
);
```

两个入口都用 `options.utcOffsetMinutes` 解释钟表；农历入口还会把同一份历法设置
用于农历转公历，避免转换和排盘采用不同口径。

只有四柱、没有可信出生时刻时，使用纯规则入口，不要虚构日期：

```js
import { analyzePillars, packPillar } from 'bazi-lite';

const analysis = analyzePillars({
  year: packPillar(2, 6),
  month: packPillar(6, 2),
  day: packPillar(5, 9),
  hour: packPillar(0, 0),
});
```

`analyzePillars()` 可读取十神、藏干、长生、纳音、附加柱和关系，但不会提供需要
出生瞬间的起运时刻。

## 起运、大运与反查

命盘已经保存性别、节气与钟表设置，计算运限时无需重新拼装时间参数：

```js
const qiYun = chart.getQiYun();
const daYun = chart.getDaYunTable();

console.log(qiYun.direction, qiYun.referenceJie);
console.log(qiYun.startAgeYears, qiYun.startCivilTime);

for (const item of daYun) {
  console.log(
    unpackPillar(item.pillar).name,
    item.startVirtualAge,
    item.endVirtualAge,
    item.startCivilTime,
  );
}
```

按三柱或四柱反查时必须给出有限日期范围：

```js
import { reverseLookupBazi } from 'bazi-lite';

const candidates = reverseLookupBazi({
  ...chart.pillars,
  startDate: { year: 1990, month: 1, day: 1 },
  endDate: { year: 2010, month: 12, day: 31 },
  options: chart.options,
});

for (const candidate of candidates) {
  console.log(candidate.timeCandidate?.startTime, candidate.chart.pillars);
}
```

反查沿用正向排盘的历法、太阳时与晚子时设置，并在交节日保留节前、节后候选。

## 示例导航

| 需求 | 指南 |
| --- | --- |
| 钟表时间、真太阳时或直接用四柱建盘 | [创建八字](./docs/guide.md#创建八字) |
| 读取十神、藏干、关系、神煞及 JSON | [读取命盘](./docs/guide.md#读取命盘) |
| 起运、大运及三种边界模型 | [起运与大运](./docs/guide.md#起运与大运) |
| 按三柱或四柱反查出生时间 | [四柱反查](./docs/guide.md#四柱反查) |
| 晚子时、历史历法与默认设置 | [晚子时历史边界与默认值](./docs/guide.md#晚子时历史边界与默认值) |

## 功能

- 四柱、十神、藏干、十二长生、纳音，以及命宫、身宫、胎元、胎息。
- 天干地支关系与神煞查询。
- 起运、大运、小运、流年和人元司令。
- 钟表时间、地方平太阳时、真太阳时及三种晚子时规则。
- 指定日期范围内的三柱/四柱反查。
- JSON 命盘快照，包含出生时间与计算设置。

## 主要入口

| 任务 | API |
| --- | --- |
| 从真实钟表时间排盘 | `BaziChart.fromZonedTime()` |
| 从公历日／农历日和时辰排盘 | `BaziChart.fromSolarDay()`／`BaziChart.fromLunarDay()` |
| 从物理瞬间和已处理钟面排盘 | `BaziChart.fromInstant()`／`calculateBazi()` |
| 只解释一组已知四柱 | `analyzePillars()` |
| 起运与大运 | `chart.getQiYun()`／`chart.getDaYunTable()` |
| 神煞与干支关系 | `chart.getShenSha()`／`collectChartRelations()` |
| 三柱、四柱反查 | `searchBaziDates()`／`reverseLookupBazi()` |
| JSON 快照 | `chart.toJSON()`／`JSON.stringify(chart)` |

## 常用设置

默认采用中国历史历法、UTC+8 历法日界和出生钟表时间；23:00 起按次日日柱计算。
起运默认使用传统三天一岁模型，大运每十个民历年一步，默认生成八步。

通过 `BaziOptions` 配置历法、时区、子时规则和运限。
真太阳时需设置 `clockMode: BAZI_CLOCK_MODE.TRUE_SOLAR` 并提供经度；
`options.with(...)` 可创建一份调整后的配置。

完整参数、默认值和独立示例见[使用指南](./docs/guide.md)。

命盘会保留创建时的历法、时区、太阳时、子时和节气精度设置；`getQiYun()`、
`getDaYunTable()` 等命盘方法继续使用这些设置。底层自由函数仍允许另传设置，便于
研究比较，但在交节、换日、闰月或历史改历边界混用口径可能得到不一致结果；一般应
使用原命盘的 `chart.options`，需要更换口径时重新建盘。

## 导出命盘

沿用快速开始中的 `chart`：

```js
const snapshot = chart.toJSON();
const json = JSON.stringify(chart, null, 2);
console.log(snapshot.schemaVersion, json);
```

导出包含四柱、神煞、关系、出生钟表和排盘时间。
未提供性别时，快照中的 `fortune` 为 `null`。
字段说明见[JSON 与反查指南](./docs/guide.md)。

## 使用范围

日期采用天文年号及 1582 年儒略历/格里历切换规则。
天文精度取决于核心库；传统规则的输出用于术数研究和应用展示。
本包提供计算与数据，不包含网页界面。

## 文档与许可

[使用指南](./docs/guide.md)涵盖读取命盘、太阳时、神煞、运限、反查与默认设置。
[English README](./README.en.md) 和 [English guide](./docs/guide.en.md) 提供英文说明。

代码采用 [Apache-2.0](./LICENSE)。
本包来源说明见[中文第三方声明](./THIRD_PARTY_NOTICES.zh-CN.md)；天文与历史
数据来源另见核心库的[中文第三方声明](https://github.com/RedSC1/js-ephemeris-lite/blob/main/THIRD_PARTY_NOTICES.zh-CN.md)。

## 自定义神煞

`BaziShenShaCatalog` 支持不可变用户模块和选择快照，与 C++ 语义对齐。
内置 66 种不可覆盖或删除，通过 `disabledIds` 停用；替代流派使用独立模块 ID。
见 [用户模块说明](docs/shen-sha-catalog.md)。
