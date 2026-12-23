# 牧场修蹄大师 · Pasture Hoof Master

> 抖音小站竖屏分层打薄、多结局解压养成小游戏。纯原生 JavaScript + Canvas 2D，无任何框架与构建依赖。

## 玩法简介

扮演牧场修蹄师，给奶牛做一次完整的护蹄护理：**喂草安抚 → 固定保定 → 分层打薄修蹄 → 评估打分 → 上药包扎 → 康复护理**，最后生成专属「档案卡」与结局图鉴。

- **分层打薄**：基于厚度场（`thickness_field`）与流体模拟（`fluid_system`）的修蹄手感，配合手锯 / 修蹄钳 / 打磨机 / 热风枪 / 喷剂 / 检测仪 / 绷带 / 止血夹等多套工具。
- **多结局与收集**：每头奶牛有品种、性格与蹄况差异，评估结果影响康复与结局，解锁档案卡与结局图鉴。
- **双端运行**：同一套代码同时支持 **H5 网页（`index.html`）** 与 **抖音小游戏（`game.js` + 抖音开发者工具 / DouBridge）**。
- **完整音频与美术**：内置 1 段 BGM + 18 个音效、16 张工具/场景图、子集化中文字体。

## 快速运行

### H5 预览
直接双击打开 `index.html`，或用任意静态服务器托管根目录：

```bash
npx serve .
# 或
python -m http.server 8080
```

### 抖音小游戏
用抖音开发者工具导入本项目根目录（`project.config.json` 已配置 `compileType: "game"` 与 DouBridge 入口 `game.js`），填入自己的 AppID 后即可真机预览 / 上传。

## 目录结构

```text
.
├── index.html                 # H5 入口（按序加载 src 脚本）
├── game.js                    # 小游戏入口：双运行时引导 + App 启动
├── game.json                  # 小游戏配置（竖屏、状态栏、超时）
├── project.config.json        # 抖音开发者工具工程配置
├── assets/
│   ├── audio/                 # 1 段 BGM + 18 个交互音效（.mp3）
│   ├── fonts/                 # NotoSansSC 子集字体
│   └── images/                # 图标、工具、徽章、场景图
└── src/
    ├── config.js              # 配色、奶牛设定、工具与数值配置
    ├── platform.js            # 抖音小游戏 / H5 平台适配与安全区
    ├── audio.js               # 音频管理
    ├── assets.js              # 资源加载
    ├── canvas_utils.js        # Canvas 绘制工具
    ├── cow_renderer.js        # 奶牛与蹄部渲染
    ├── case_generator.js      # 随机病例生成
    ├── fluid_system.js        # 流体/污物模拟
    ├── thickness_field.js     # 蹄壁厚度场
    ├── evaluator.js           # 修蹄结果评估
    ├── app.js                 # 场景调度与主循环
    └── scenes/                # 喂草 / 牧场 / 修蹄 / 康复 / 档案卡 / 结局图鉴
```

## 说明

- 项目为纯静态前端，无需安装依赖或编译；音效与字体均为本地资源，离线可玩。
- `project.config.json` 中的 AppID 为占位符，发布前请替换为自己的抖音小游戏 AppID。
