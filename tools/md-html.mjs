// Markdown 조각 여러 개를 HTML로 바꾼다. stdin: JSON 문자열 배열, stdout: JSON HTML 배열.
//   echo '["# 제목"]' | node scripts/md-html.mjs
import { marked } from "marked";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const parts = JSON.parse(input);
// "2.9~2.11, 2.13~2.14" 같은 범위 표기가 GFM 취소선(~...~)으로 바뀌지 않게 코드 블록 밖의 숫자~숫자를 이스케이프한다.
const keepTilde = (md) => md.split(/(```[\s\S]*?```)/).map((part, i) =>
  i % 2 ? part : part.replace(/(\d)~(?=\d)/g, "$1\\~")).join("");
process.stdout.write(JSON.stringify(parts.map((md) => marked.parse(keepTilde(md), { gfm: true }))));
