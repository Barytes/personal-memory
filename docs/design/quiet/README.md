# Memory 界面研究 02

用浏览器打开 [交互原型](index.html)，顶部切换两种打开方式。[静态对照图](overview.png)依次展示时间线、专注记录和录音状态。演示使用虚构内容，不采集或上传任何数据，刷新后重置。

## 参照与取舍

| 参考 | 从中借用的设计判断 |
| --- | --- |
| [ChatGPT 移动端](https://help.openai.com/en/articles/20001723-using-the-new-experience-in-the-chatgpt-mobile-app) | 将常用输入与展开后的附加操作分层。这里把输入留在拇指附近，图片、文件和链接收进加号。保存后只生成自己的记录。 |
| [Claude iOS 界面更新](https://claude.com/changelog/claude-for-ios-design-refresh) | 比较消息区、输入框和导航的视觉层级。把品牌感集中到字标、底色和日期，正文保留易读的黑体。 |
| [Wispr Flow 的手机录音控制](https://docs.wisprflow.ai/articles/6391241694-Use-Flow-hands-free) | 声音输入贴近正在编辑的内容。用原地展开的计时和波形表示状态，保留取消和完成两个动作。这里保存原音。 |
| [Drafts](https://getdrafts.com/) | 比较直接开始新记录和先回看历史两条路径。专注版让上次写的私人内容默认不出现在屏幕上。 |
| [Bear 排版](https://bear.app/faq/typography-options/) | 用行距、段距与阅读宽度建立层次，桌面保持单列。 |
| [Tot](https://tot.rocks/) | 单窗口，尽量少的长驻工具。 |

## 待选择

建议将「翻阅」作为已有内容时的默认时间线，把「落笔」用作首次进入的空状态或单独的快速记录入口。两个原型仅用于对比，没有变更产品的默认首页约定。

试用时可先输入一句话，再用加号插入示例照片，点麦克风追加模拟录音，点击勾号后看时间线是否只新增一条。再试仅录音、取消录音、打开日期记录和文件预览。播放、录音、附件和目录均为交互示意。没有实现账号、权限、真实保存或后端。
