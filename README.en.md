<p align="center">
  <img src="public/mark.svg" width="60" alt="PhraseLens">
</p>

<h1 align="center">PhraseLens · 句析</h1>

<p align="center"><a href="./README.md">简体中文</a> · <strong>English</strong></p>

<p align="center">Find the main idea of a long English sentence, then see how each phrase fits.</p>

<p align="center"><a href="https://github.com/M1saka2003/PhraseLens/releases/latest">Download the latest Windows release</a></p>

## Explore a sentence

> The book that you lent me last week helped me understand why small habits matter.

PhraseLens helps Chinese speakers read English. The top pane highlights grammatical roles in the original text. The bottom pane shows a Chinese translation, a shorter version of the sentence, and grammar notes. Select a highlighted phrase to see its meaning in Chinese.

**Chinese translation**　你上周借给我的那本书让我明白了，为什么小习惯也很重要。

**Core sentence**　The book helped me understand why small habits matter.

The app displays labels and explanations in Chinese. Here is what the labels in the built-in example mean.

| Select a phrase | Grammatical role | How to read it |
| --- | --- | --- |
| The book | Subject | What helped me understand something? The book. |
| that you lent me last week | Relative clause | Which book? The one you lent me last week. |
| helped | Verb | What did the book do? It helped someone do something. |
| me | Object | Who received the help? I did. |
| understand | Object complement | What did the book help me do? Understand something. |
| why small habits matter | Object clause | What did I come to understand? Why small habits matter. |

## Read at your own pace

- **Explore nested clauses.** Select the relative clause to see which noun it describes, then select `lent` inside it to see the verb’s role. Use the arrow to collapse or expand the clause.
- **Switch between text and annotations.** Paste a passage and press `Ctrl + Enter` to analyze it. Switch back to the original to edit and try again.
- **Read one sentence at a time.** Select a sentence number or use the arrow buttons. The notes follow your selection while the passage stays in view.
- **Explore grammar in context.** See what a clause modifies, what a pronoun refers to, and how common expressions work.
- **Adjust the layout.** Drag the divider to give either pane more room. Double-click it to restore the default layout.
- **Copy and start fresh.** Copy the original passage or its full translation. Press `Ctrl + N` to start a new passage.

## Choose how to analyze text

Explore the built-in example without a model. For your own text, connect to a local Strata server or an API compatible with OpenAI Chat Completions. You can enable deeper reasoning on supported models. Remote providers receive the text you submit and may charge for requests.

> If a clause cannot be matched to the original text, PhraseLens warns you and keeps the phrases it can match. The model may still miss a clause or misinterpret a sentence.
