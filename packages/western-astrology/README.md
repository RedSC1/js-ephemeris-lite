# western-astrology-lite

星盘可传 `housePlacement: "geometric"` 对天体使用几何落宫。默认按黄经插值，阿拉伯点始终按黄经落宫。

轻量西洋占星星盘库，依赖 `astrology-core-lite` 与 `js-ephemeris-lite`。星体列表由调用者明确传入；内置支持太阳、月球、行星和常用月球虚点。

```js
import {
  HERMETIC_LOTS,
  calculateWesternChart,
} from 'western-astrology-lite';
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

`western-astrology-lite/hamburg` 使用与 [Taiyin C++ 的可选 TKC1 星表](https://github.com/RedSC1/taiyin-ephemeris/tree/v1.6.0/extras/hamburg-neely) 相同的 Neely 八颗汉堡虚星参数。它们是占星假设点，不是观测天体。轨道根数以 J1900 平黄道和平春分点为准，平均运动由半长轴计算。JS 使用自身的轻量星历计算地心视位置，并不加载 DE441。来源见 [DATA_LICENSE.md](./DATA_LICENSE.md)。

```js
import { HAMBURG_POINTS, hamburgPoint } from 'western-astrology-lite/hamburg';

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
import { asteroid } from 'western-astrology-lite/asteroids';

const targets = ['sun', 'moon', asteroid('ceres'), asteroid('chiron')];
```

本包不提供全局 target/provider 注册表。扩展只通过局部的 `keplerianBody()`、`arabicPart()` 和官方可选适配入口完成。
