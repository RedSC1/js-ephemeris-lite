# 小行星与半人马小行星

[English](./README.en.md)

`asteroid-ephemeris-lite` 是 `js-ephemeris-lite` 的可选小天体星历包，提供九个小天体在固定 J2000 平黄道坐标轴中的日心和地心几何位置。接口返回三维 AU 向量，可用于一般几何计算，并非只保留黄经或专门面向占星用途。

**1.4.0** — 九颗小天体采用分表和混合量化，支持按名称导入。通用接口保留，量化可能引入微小数值差异。

## 安装

```sh
npm install js-ephemeris-lite asteroid-ephemeris-lite
```

## 使用

只需要固定几颗时，使用具名函数，支持 Tree Shaking 的 ESM 打包器就能移除未使用的星表。

```js
import { erosHeliocentricPosition, chironGeocentricPosition } from 'asteroid-ephemeris-lite';

const eros = erosHeliocentricPosition(2451545);
const chiron = chironGeocentricPosition(2451545, 'mid');
```

以下每个前缀都提供 `HeliocentricPosition(jdTT)` 和 `GeocentricPosition(jdTT, accuracy?)`：`ceres`, `pallas`, `juno`, `vesta`, `eros`, `lilith1181`, `chiron`, `pholus`, `nessus`。

运行时才确定天体时，请使用原通用接口。它会保留九张表，但每颗仅在首次调用时解码，并与具名接口共享缓存。按需打包不会缩小 npm 安装包。

```js
import {
  ASTEROID,
  asteroidGeocentricPosition,
  asteroidHeliocentricPosition,
} from 'asteroid-ephemeris-lite';

const jdTT = 2451545;
const ceresFromSun = asteroidHeliocentricPosition(ASTEROID.CERES, jdTT);
const chironFromEarth = asteroidGeocentricPosition(ASTEROID.CHIRON, jdTT, 'accurate');
```

支持谷神星、智神星、婚神星、灶神星、爱神星、1181 Lilith，以及 Chiron、Pholus、Nessus。`LILITH_1181` 明确指编号 1181 的小行星，不是月球远地点相关的“黑月莉莉丝”。

## 时间、坐标与修正

- 输入为有限的 `JD(TT)`，范围为天文纪年 -3000～3000 年。
- 输出为固定 J2000 平黄道与平春分点坐标轴中的 AU 向量。
- 日心接口以太阳为中心；地心接口减去所选 `accuracy` 档位的地球日心位置。
- 结果是几何位置，不含光行时、光行差、引力偏折、岁差章动或地形视差。
- 离线源样本使用 TDB；TT 与 TDB 的毫秒级周期差远小于本轻量模型的误差预算。

每个分段在边界附近使用五次平滑校正，使相邻位置连续。该处理消除了直接切换独立拟合分段产生的位置跳变；当前接口不提供小行星速度，因此不承诺解析速度精度。

## 模型与精度

六个中低偏心率对象使用分段轨道要素 Poisson 模型；三个半人马对象使用自适应分段的 Cartesian Chebyshev 模型。后者直接以三维位置误差选段，不再只按地心方向误差筛选。

前六颗按轨道要素分别量化，长期项使用更细步长；三颗半人马的坐标系数使用 32 km 步长。步长不代表位置误差上限。分段边界、频率不变。

下表是九颗合计 1,207,800 个日心样本（分段附近及较短的 JPL 区间额外采样，官方与积分延长数据来源见下文）相对离线基准向量的观测结果，不是对任意时刻的严格上界。公开的 `ASTEROID_MODEL_INFO.positionErrorBudgetKm` 使用更保守的回归阈值。

| 对象 | 三维位置 RMS | 三维位置最大值 | 方向最大值 |
| --- | ---: | ---: | ---: |
| Ceres | 14,772 km | 59,372 km | 32.090″ |
| Pallas | 25,481 km | 164,307 km | 129.428″ |
| Juno | 46,987 km | 252,740 km | 172.564″ |
| Vesta | 13,321 km | 40,466 km | 24.223″ |
| Eros | 20,578 km | 102,249 km | 123.671″ |
| 1181 Lilith | 7,380 km | 45,166 km | 27.886″ |
| Chiron | 613 km | 4,496 km | 0.520″ |
| Pholus | 612 km | 5,039 km | 0.592″ |
| Nessus | 537 km | 1,370 km | 0.108″ |

这些模型适合体积受限应用中的近似位置、可视化和候选事件筛选。测量归算、掩星预报、航天器导航或需要公里级保证的工作，应直接使用覆盖相应年代的 JPL SPK 或其他经过验证的数值星历。

## 数据来源与长年代限制

- Ceres、Pallas、Juno、Vesta 在本模块的完整范围内使用 JPL `sb441-n16` 样本。
- Eros 约 1550～2650 年使用 JPL `sb441-n373s`；范围外来自项目离线生成的连续数值积分数据。
- 1181 Lilith、Chiron、Pholus、Nessus 约 1799～2101 年使用 JPL Horizons SPK；范围外来自同一离线数据工程的连续数值积分扩展。

后两类对象在官方 SPK 区间外不应被描述为 JPL 直接星历。长年代结果还受初始轨道、扰动模型及近距离遭遇的混沌放大影响，年代越远不确定性通常越大。

小行星系数不包含在 `js-ephemeris-lite` 主包中，只有安装本包的项目才会下载这些数据。
