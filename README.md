<p align="center">
  <img src="public/mark.svg" width="60" alt="句析">
</p>

<h1 align="center">句析 · PhraseLens</h1>

<p align="center"><strong>简体中文</strong> · <a href="./README.en.md">English</a></p>

<p align="center">读英语长句时，先看懂主干，再弄清每个词组的作用。</p>

<p align="center"><a href="https://github.com/M1saka2003/PhraseLens/releases/latest">下载已发布的 Windows 版</a></p>

## 看懂一个长句

> The book that you lent me last week helped me understand why small habits matter.

句析把原文和讲解放在同一个窗口里。上半区用颜色标出语法成分，下半区显示中文译文、句子主干和语法详解。点击原文中的色块，就能看到对应的中文释义。

**译文**　你上周借给我的那本书让我明白了，为什么小习惯也很重要。

**主干**　The book helped me understand why small habits matter.

| 点击原文 | 语法标注 | 读懂它的作用 |
| --- | --- | --- |
| The book | 主语 | 是什么让我明白了这个道理？那本书。 |
| that you lent me last week | 定语从句 | 哪本书？你上周借给我的那本。 |
| helped | 谓语 | 这本书帮了我什么忙？接着看后面的动作。 |
| me | 宾语 | 得到帮助的人是我。 |
| understand | 宾语补足语 | 说明这本书帮我做到了什么。 |
| why small habits matter | 宾语从句 | 我明白了什么？为什么小习惯很重要。 |

## 逐句精读

- **分层看从句**　先点「定语从句」看它修饰哪个词，再点框内的 `lent` 看它在从句中的作用。点箭头可收起或展开内部成分。
- **原文与标注切换**　粘贴英文，按 `Ctrl + Enter` 开始解析。可以随时切回原文修改，再重新分析。
- **段落逐句阅读**　点击句首序号，或用左右箭头切换句子。下方讲解会跟着切换，原文仍在上方。
- **语法详解**　结合上下文讲解从句修饰谁、代词指什么，以及固定搭配怎么理解。
- **调整阅读空间**　拖动分隔条为原文或讲解留出更多空间，双击恢复默认布局。
- **复制与新建**　一键复制原文或全文译文，按 `Ctrl + N` 开始下一段。

## 选择分析方式

内置示例无需连接模型。分析自己的英文时，可以连接本机 Strata，也可以使用兼容 OpenAI Chat Completions 的 API。支持的模型可开启深度思考。使用远程服务时，原文会发送给所选服务商，可能产生费用。

> 部分从句范围与原文对不上时，句析会提示并保留能对齐的词组。模型仍可能漏标或误解句意。
