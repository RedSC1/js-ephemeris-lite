# astrology-core-lite

面向占星体系的共享数学内核。它提供宫位几何、恒星黄道与 Ayanamsha、月球交点与远地点以及局部开普勒天体描述，不包含西洋占星、七政四余或印度占星的体系规则。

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
