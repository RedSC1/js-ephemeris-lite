# star-catalog-lite

`js-ephemeris-lite` 的可选亮星数据包。它无损压缩了 C++ Taiyin 生成的
TSC1 v1 lite 星表，包含 2,057 条恒星/特殊方向记录和 12,242 个可搜索别名；
没有在 JS 包中再次筛选、删减或重建星表。

**1.4.0** — npm 只分发一份压缩表。两个加载函数用法不变；直接引用原始文件的应用需要迁移。

## 安装

```sh
npm install js-ephemeris-lite star-catalog-lite
```

## 使用

```js
import { fixedStarPosition } from 'js-ephemeris-lite/fixed-stars';
import { loadLiteStarCatalog } from 'star-catalog-lite';

const catalog = await loadLiteStarCatalog();
const spica = fixedStarPosition(catalog, '角宿一', 2460000.5);
console.log(spica.rightAscensionDeg, spica.declinationDeg);
```

在源码仓库中可直接运行完整演示：

```sh
npm run demo:fixed-stars -- 角宿一 2460000.5
```

演示会输出命中的星表记录、ICRF 三维位置和速度，以及默认当日真参考系下的
视赤经、视赤纬、视黄经、视黄纬和角速度。

## 查询方式

`catalog.find()` 会先按 TSC1 规则规范化 ASCII 大小写、空格、连字符和下划线，
中文保持原样。找不到时返回 `null`：

```js
catalog.find('Vega');       // 常用名
catalog.find('HIP-91262');  // HIP 编号
catalog.find('Alpha Lyr');  // Bayer 名称
catalog.find('角宿一');     // 中文星名
```

主要入口如下：

| API | 用途 |
| --- | --- |
| `loadLiteStarCatalog()` | 加载并解析随包 TSC1 表 |
| `loadLiteStarCatalogBytes()` | 只取得原始二进制字节 |
| `LITE_STAR_CATALOG_URL`、`PACKED_STAR_CATALOG_URL` | 同一份压缩资源的 URL |
| `LITE_STAR_CATALOG_INFO` | 还原后 TSC1 的记录数、大小和 SHA-256 |

恒星位置计算 API 位于 `js-ephemeris-lite/fixed-stars`。格式细节、参考系、单位和
模型限制见主仓库的
[`docs/fixed-stars.md`](https://github.com/RedSC1/js-ephemeris-lite/blob/main/docs/fixed-stars.md)。

### 资源迁移

不再导出 `star-catalog-lite/catalog.tsc1`。原来直接读取该文件或 URL 的应用，
请改用 `await loadLiteStarCatalogBytes()` 获取标准 TSC1 字节。
自行部署时只需复制 `stars-bright-v5.tsp1.gz`（约 202 KiB）。

Node.js 使用内置 zlib，浏览器使用 `DecompressionStream` 解开 gzip，再将 TSP1 还原为 TSC1。
不支持该 API 的浏览器需要服务器为这个文件设置 `Content-Encoding: gzip`，
由浏览器自动解压。不要再次压缩文件。无法解压时加载函数会报错。

### 重新生成

在源码的 `packages/star-catalog` 下运行 `npm run generate`。
TSP1 是 bright-v5 专用传输编码：恒星记录按字节列重排，别名按字符串偏移差分，
还原时重算哈希并排序。生成器校验原始 SHA-256 和逐字节往返结果。
可通过 `PACKED_STAR_CATALOG_URL` 或 `star-catalog-lite/catalog.tsp1.gz`
取得压缩文件；手动解开 gzip 后调用 `unpackLiteStarCatalogBytes(bytes)`。
解码时校验 Adler-32，损坏会抛错，不会再请求原表。

## 内容

- 1,630 颗有可靠星表视星等且满足 `V <= 5.0` 的亮星；
- Stellarium 中国星官连线使用的全部 1,385 个 HIP 恒星；
- Stellarium 西方黄道十二宫连线使用的全部 141 个 HIP 恒星；
- 两套文化连线合并后共有 1,399 颗，其中 425 颗是亮星基线以外的补充；
- 银河中心等两个无星等特殊方向记录，最终合计 2,057 条记录；
- 保留可唯一对应恒星的传统星名，包括“织女一”“角宿一”“毕宿一”等；
- 12 个同时指向多颗恒星的重名别名未写入，因为 TSC1 别名查询是一对一的；
- Gaia DR3、HIP、HR、HD、Bayer、Flamsteed 和常用名称查询。

原表 `data/stars-bright-v5.tsc1` 仅在源码仓库中用于生成和校验。
还原后的 TSC1 SHA-256：

```text
91587ffc17edde9c0736c0df821a5a9a97adda8bfe82ddfdae0d79e4f3312f40
```

更大的 TSC1 表可由 `js-ephemeris-lite/fixed-stars` 读取，但不随本包分发。
数据来源和能力边界见中英文第三方声明。
