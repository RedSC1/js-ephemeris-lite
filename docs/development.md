# 开发与测试

[返回首页](../README.md) · [架构](./architecture.md)

## 紧凑表生成

以 `scripts/series-input/` 下的未量化表为唯一输入。这里的原表是项目已经筛选、校准过的级数，不是上游完整理论。输入及生成脚本均不进入 npm 包。

1. 只改量化参数或更新已排好序的表时，运行 `npm run generate:compact`。
2. 若改变选项或排序，先核对地球的事件专用前缀，再运行 `npm run generate:position-tiers` 重排其他行星和月球并自动生成紧凑表。不要用量化后的表重新排名。
3. 更新纪年来源时，先运行 `tools/build-chinese-era-data.mjs` 生成未压缩输入，再运行 `npm run generate:compact`。生成器会逐字段验证还原值。
4. `npm run verify:compact` 只比较生成结果，不写入。提交时同时包含输入、生成器与生成结果。另跑下方测试；更改数值预算时还须用独立星历检查位置和速度。

每颗行星分别保存系数、频率索引差分、振幅位宽和频率元数据四条码流。索引从 0 起，跨坐标和次数连续累计，以索引位宽对应的 2 的幂取模（不是频率个数）。这一步不改变已量化的数值。

普通行星按时间幂和频率给振幅与相位分配精度。频率按天体共享，采用所有引用项中最严格的精度。冥王星长期模型使用有界的勒让德基，近代切比雪夫表单独量化。月球只在初始化时重建相位，求值仍使用八次相位多项式。月球振幅、相位索引和冥王星近代系数按整数位宽编码，不增加量化误差。

更新历史历法时，运行 `npm run generate:historical-calendar-data`，从相邻的 Taiyin C++ 仓库重新导入原始位图并生成紧凑表。每个字符按低位优先保存三项修正，三进制 0、1、2 对应 −1、0、+1 日。`HISTORICAL_PROFILE_INFO.packedBitBytes` 仍表示原始位图大小，不是字符串长度。

编码不是加密，也不依赖浏览器专有 API。

## 本地开发

需要 Node.js 18+ 和 npm。以下命令从仓库根目录执行：

```sh
npm install
npm run demo -- 2451545
npm run build:workspaces
npm test
npm run test:types
npm run test:workspaces
npm run test:exhaustive --workspace=huangli-lite
```

命令行示例位于 `examples/ephemeris.mjs`。
根目录 `npm test` 使用 Node 测试发现机制；workspace 测试包含各包的构建和示例类型检查。
黄历的 `test:exhaustive` 在规则输入矩阵上核对保存的 SHA-256 指纹。
需要现场运行参考实现时，参见仓库的 `scripts/oracles/README.md`；常规测试不依赖 C++ 或 Dart。

## 打包验证

```sh
npm pack --dry-run
npm pack --dry-run --workspace=bazi-lite
npm pack --dry-run --workspace=ziwei-lite
npm pack --dry-run --workspace=huangli-lite
```

这些命令不会发布 npm；各包 `prepack` 会执行其测试。
包内应包含入口、类型声明、README、docs 与许可证，核心另包含运行时系数和历表数据。
完成构建后，可使用 `--ignore-scripts` 仅检查打包文件清单。

## 参考数据与再生成

常规测试使用仓库中的生成数据和参考样本。以下工具用于维护历史历表：

| 工具 | 用途 |
| --- | --- |
| `tools/generate-calendar-data.mjs` | 生成历史历法归日数据 |
| `tools/build-chinese-era-data.mjs` | 生成历史纪年数据 |
| `tools/verify-chinese-era-data.mjs` | 校验纪年数据与源资料的一致性 |

`tools/chinese-era-ruler-names.js` 是生成与校验共用的人工校对表，不属于运行时数据。
重新生成或执行 `npm run verify:chinese-era-data` 前，须按脚本参数准备源文件与路径。
生成与校验需要对应的源资料文件。

行星、月球及气朔初值模型的生成器未公开。仓库提供运行时系数和参考样本；
使用、构建与常规测试不需要生成器。系数的文件位置、结构和单位见
[星历模型与运行时数据](./architecture.md#星历模型与运行时数据)。
