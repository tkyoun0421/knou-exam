# 방통대 기출 풀이

한국방송통신대학교 기출문제를 풀고, 고른 답이 맞았는지 확인한 뒤 바로 해설을 보는 페이지입니다.

- 사이트: https://tkyoun0421.github.io/knou-exam/
- 정답과 해설은 공식 답안이 아닙니다. 교재 내용으로 직접 풀어 정리했습니다.

## 과목

| 과목 | 시험 | 범위 |
| --- | --- | --- |
| [컴퓨터과학개론](https://tkyoun0421.github.io/knou-exam/cs-intro/) | 출석수업대체시험 (1학년 2학기) | 2015~2019학년도, 75문항 |

## 구조

```
subjects/<과목>/
  subject.json      제목·시험 이름·학년·연도 범위
  explanations.md   해설지 (정답 / 보기 해설 / 개념 정리)
  questions.py      시험지 원문 (문제·지문·그림·보기)
tools/
  build.py          subjects → docs 빌드
  template.html     문제 풀이 페이지 틀
  home.html         과목 목록 첫 화면 틀
  figures.py        트리·그래프·연결 리스트·스택 그림(SVG)
  md-html.mjs       Markdown → HTML (marked)
docs/               빌드 결과. GitHub Pages가 이 폴더를 서비스한다
```

## 빌드

```
npm install
python3 tools/build.py            # 모든 과목
python3 tools/build.py cs-intro   # 한 과목만
```

빌드할 때 해설지 제목에 적힌 정답과 시험지 보기 원문을 대조해서, 어긋나면 `확인 필요`로 알려 줍니다.

## 과목 추가

1. `subjects/<slug>/`를 만들고 위 세 파일을 넣는다. 해설지 형식은 `subjects/cs-intro/explanations.md`를 따른다.
2. 그림이 필요한 문항은 `tools/figures.py`에 그림 함수를 추가하고 `FIG`에 등록한다.
3. `python3 tools/build.py`로 빌드한 뒤 `docs/`까지 커밋한다.
