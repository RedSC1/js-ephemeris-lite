# astrology-core-lite

一个 npm 包。根入口提供公共数学函数；西洋占星、推运、返照、行星时与法达按子路径导入。开发阶段请使用同一分支的 js-ephemeris-lite，已发布的 1.5.0 缺少 createApparentEvaluator。

## 推运、返照与时间规则

```js
import { JulianTime } from 'js-ephemeris-lite/time';
import { calculateWesternChart } from 'astrology-core-lite/western';
import { calculateTransit, calculateSecondaryProgression, calculateTertiaryProgression,
  calculateSolarArc, calculateHarmonic, calculateDraconic } from 'astrology-core-lite/progressions';
import { calculateLunarReturn } from 'astrology-core-lite/returns';
import { calculateFirdaria, calculatePlanetaryHour } from 'astrology-core-lite/timing';

const natalTime = JulianTime.fromTT(2451545), targetTime = JulianTime.fromTT(2460409);
const location = { longitudeDeg: 116.4, latitudeDeg: 39.9 };
const options = { location, targets: ['sun', 'moon', 'true-node'] };
const natal = calculateWesternChart({ ...options, time: natalTime });
const input = { ...options, natalTime, targetTime };
const transit = calculateTransit(natal, { ...options, time: targetTime });
const secondary = calculateSecondaryProgression(input);
const tertiary = calculateTertiaryProgression({ ...input, mode: 'I' });
const arc = calculateSolarArc(input);
const harmonic = calculateHarmonic(natal, 12);
const draconic = calculateDraconic(natal);
const lunar = calculateLunarReturn({ ...options, natalTime, startTime: targetTime });
const periods = calculateFirdaria({ natalTime, targetTime, sect: natal.sect });
const hour = calculatePlanetaryHour({ time: targetTime, observer: location, offsetMinutes: 480 });
```

- 双盘比较默认固定本命盘，第四参数可用 `both` 或 `static`。要求相同黄道；沿用本命落宫方法。精确相位、无速度或相对静止时入相标记为 null。
- 次限按 365.242189 日折合一日；三限 I 按 27.32158218 日折合一日，II 按一年折合一个回归月。三限默认只计整期，可选 `continuous: true`。宫头直接按推运时刻及地点重算，速度按星历日计。
- 月返从起点（含）向后查找；太阳弧按次限太阳与本命太阳的黄经差旋转。泛音盘按阶数乘黄经，不生成宫头；龙首盘默认真升交点，可选 mean-node。
- 法达按 TT、固定年长（yearDays）划分 75 年循环，夜盘 nightNodes 默认 last，可选 after-mars；交点无子限。行星时从当地日出换日，昼夜各分十二份，缺日出日落时报错，时区为固定分钟偏移。

宫位算法对齐 Taiyin C++ 1.6.0。支持整宫、等宫、Porphyry、Placidus、Koch、Regiomontanus、Campanus、Alcabitius、Polich/Page、Morinus、Equal MC、Vehlow、Sripati 和 Meridian。极区无法计算 Placidus 或 Koch 时抛出 RangeError，不自动换宫制。

`housePosition` 按黄经插值；`housePositionFromEcliptic` 使用当日热带黄经、黄纬（度），支持 `GEOMETRIC_HOUSE_SYSTEMS` 中的八种宫制。Koch 近似须显式传入 `allowKochApproximation: true`，结果以 `approximate` 标记。

```js
import { housePositionFromEcliptic } from 'astrology-core-lite';
const placement = housePositionFromEcliptic({
  system: 'meridian', armcDeg: 123.456, latitudeDeg: 39.9167,
  trueObliquityDeg: 23.436, longitudeDeg: 41, eclipticLatitudeDeg: 5.25,
});
```

```js
import { calculateHouses } from 'astrology-core-lite';
import { JulianTime } from 'js-ephemeris-lite/time';

const houses = calculateHouses({
  time: JulianTime.fromDate(new Date()),
  longitudeDeg: 116.3833,
  latitudeDeg: 39.9167,
  system: 'placidus',
});
```

本包没有全局天体注册表。自定义开普勒天体由 `keplerianBody()` 创建为局部不可变对象。
轨道根数不是 J2000 分点时可传 `equinoxJdTT`；内核会先把该平均黄道/春分点下的
三维坐标旋转到统一的 J2000 平均黄道坐标，再进入视位置计算。

## 恒星黄道与参考平面

内置 Fagan/Bradley、Lahiri、Raman、Krishnamurti、True Revati, True Pushya, True Mula, True Chitra 与 Galactic Center 0 Sagittarius。默认沿用 `js-ephemeris-lite` 的 Vondrák 2011 岁差；也可明确选择 IAU 2006。五种恒星锚点模型自带最小 ICRF 锚点数据，不要求安装恒星表包。

## 月球交点和远地点

使用 `lunarPointState(id, jdTT)`: `mean-node`, `true-node`, `mean-descending-node`, `true-descending-node`, `mean-lilith`, `osculating-lilith`. 真交点和密切远地点采用 Lite 月球几何状态。DE441 拟合远地点为独立入口，按需解码分段。输出单位为度和度/日。

```js
import { fittedLilithState } from 'astrology-core-lite/fitted-lilith';
const apogee = fittedLilithState(2451545);
```

独立入口按时间、东西方向、南北方向和距离分别量化，采用变长整数编码。与未量化的拟合模型对比，62,561 个采样历元中黄经、黄纬最大新增误差向上取整分别为 0.00154″、0.00128″。这是压缩引入的误差，不代表相对 DE441 的绝对精度。

```js
import { ayanamshaDegrees, siderealZodiac } from 'astrology-core-lite';

const zodiac = siderealZodiac('lahiri');
const ayanamsha = ayanamshaDegrees('lahiri', 2460409.0);
```

默认参考平面是日期平黄道。`j2000-ecliptic`、`ecliptic-at-epoch` 与 `solar-system-invariable` 通过 `siderealFrameMatrix()` 执行完整三维旋转；固定平面不能用简单的“黄经减 Ayanamsha”代替。

## astrology-core-lite/western

星盘可传 `housePlacement: "geometric"` 对天体使用几何落宫。默认按黄经插值，阿拉伯点始终按黄经落宫。

轻量西洋占星星盘库，依赖 `js-ephemeris-lite`。星体列表由调用者明确传入；内置支持太阳、月球、行星和常用月球虚点。

```js
import {
  HERMETIC_LOTS,
  calculateWesternChart,
} from 'astrology-core-lite/western';
import { JulianTime } from 'js-ephemeris-lite/time';

const chart = calculateWesternChart({
  time: JulianTime.fromDate(new Date()),
  location: { longitudeDeg: 116.3833, latitudeDeg: 39.9167 },
  targets: ['sun', 'moon', 'mercury', 'venus', 'mars', 'true-node'],
  houseSystem: 'placidus',
  parts: HERMETIC_LOTS,
});
```

`HERMETIC_LOTS` 明确采用 Paulus 的七点体系，并按依赖顺序包含福点、精神点、
爱欲点、必要点、勇气点、胜利点和复仇女神点。每个结果都带有稳定的 `glyphId`，
网页可将它映射到 Parhelion 中已绘制的 SVG/字体字形。根基、擢升、婚姻、父母、
子女、事业、财产和死亡等字形也列在 `ARABIC_PART_GLYPHS`，但这些名称在不同
作者下存在不同公式，本包不会因为已有图标就擅自选一个公式。

`astrology-core-lite/hamburg` 使用与 [Taiyin C++ 的可选 TKC1 星表](https://github.com/RedSC1/taiyin-ephemeris/tree/v1.6.0/extras/hamburg-neely) 相同的 Neely 八颗汉堡虚星参数。它们是占星假设点，不是观测天体。轨道根数以 J1900 平黄道和平春分点为准，平均运动由半长轴计算。JS 使用自身的轻量星历计算地心视位置，并不加载 DE441。来源见 [DATA_LICENSE.md](./DATA_LICENSE.md)。

```js
import { HAMBURG_POINTS, hamburgPoint } from 'astrology-core-lite/hamburg';

const chart = calculateWesternChart({
  time,
  location,
  targets: ['sun', 'moon', hamburgPoint('poseidon')],
});
```

## 传统技法

主入口还提供 `essentialDignityRulers()`、`evaluateEssentialDignity()`（守护、
擢升、三分性、埃及界与迦勒底面）、`evaluateTraditionalPlanetCondition()`
（昼夜得时、顺逆行、日心/灼伤/日光下）、`findMutualReceptions()` 和整宫制
`annualProfection()`。需要月限或不同起点时，可使用 `profectionCycle()`；其
`anchorSign` 与 `direction`（`forward` / `reverse`）必须由调用方显式选择。
`wholeSignProfection()` 提供更底层的逐步推进，并始终以本命上升星座计算宫位。
规则集和传统在 API 中保持显式，不把所有流派折成一个
不透明分数。

太阳返照使用 `findSolarReturnTime()` 求本命太阳黄经的精确回归时刻；
`calculateSolarReturn()` 再用指定地点计算返照宫位。地点不会改变返照时刻，
只会改变宫位、轴点与日夜盘。`calendarOffsetMinutes` 仅用于把目标年份映射到
本命周年，避免跨 UTC 日期的出生时间落入错误年份。

`evaluateTraditionalPlanetCondition()` 默认采用日心 17′、灼伤 8°30′、日光下
17°，也接受显式的 `solarThresholds`。三个界限会校验为
`cazimi <= combust <= underBeams`，便于调用者按所用传统调整而不改库内常量。

`compareWesternCharts(base, overlay)` 只负责两张已计算星盘之间的跨盘相位，以及
叠加盘星体落入基准盘宫位的结果。行运、次限、返照与关系盘都可复用这层；它不
擅自修改任一星盘，也不把某一种推运时间法写死进比较器。

相位目录分成五个 `MAJOR_ASPECTS`、六个常用 `MINOR_ASPECTS`，以及默认容许度
为 1° 的十二个 `HARMONIC_ASPECTS`（十分相、七分相族、九分相族与十一分相族）。
这些标识与 Parhelion 字体已有字形一一对应。`detectAspects()` 接受调用者显式传入
的定义数组，因此界面可以逐项启用、关闭或调整容许度，而无需在内核维护全局设置。

恒星黄道配置来自公共内核，西洋占星包不另存一套岁差或参考系算法：

```js
import { siderealZodiac } from 'astrology-core-lite';

const chart = calculateWesternChart({
  time,
  location,
  targets: ['sun', 'moon', 'mars', 'true-node'],
  zodiac: siderealZodiac('lahiri'),
});
```

## 可选小行星

小行星系数不会随本包安装。只有显式安装并导入 `asteroid-ephemeris-lite` 时才进入应用：

```js
import { asteroid } from 'astrology-core-lite/asteroids';

const targets = ['sun', 'moon', asteroid('ceres'), asteroid('chiron')];
```

本包不提供全局 target/provider 注册表。扩展只通过局部的 `keplerianBody()`、`arabicPart()` 和官方可选适配入口完成。
