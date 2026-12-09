import { Toaster, type ToasterProps } from "sonner";

// frontend-mono packages/ui의 ToastProvider. playground에는 ThemeProvider가 없어 테마를 prop으로 받는다(기본 light)

// 토스트 배경을 반투명으로 만든다. sonner가 종류(success·error·warning·info)별 배경을 `[data-type]` 규칙으로
// 직접 지정해 `Toaster`의 `style`로는 덮을 수 없어서, 종류별 기존 색 변수를 그대로 쓰고 알파만 낮춘다.
// - `color-mix(... 30%, transparent)`: 종류별 색은 유지하고 배경 알파만 30%로 낮춘다(`opacity`는 글자까지 흐려져서 쓰지 않는다)
// - `backdrop-filter: blur`: 뒤 화면이 비쳐 글자가 읽기 어려워지는 것을 막으려고 배경만 흐리게 한다
// - 선택자 앞의 `[data-sonner-toaster]`: sonner 규칙보다 specificity를 높여 스타일 주입 순서에 기대지 않게 한다
// - 닫기 버튼: 원형 배경·테두리를 없애 X 아이콘만 남기고 토스트 안쪽 우측 상단에 둔다(기본은 모서리에 걸친 원형 버튼이라 반투명 배경과 겹쳐 보인다)
//   · `left:auto; right/top:8px; transform:none`: sonner 기본의 좌측 상단 걸침 배치를 우측 상단 안쪽으로 옮긴다
//   · `background:transparent; border:0; border-radius:0; box-shadow:none`: 원형 모양을 만드는 속성을 모두 지운다
//   · `color:inherit`: X를 토스트 글자색(종류별 색)에 맞춘다
//   · `opacity` .6 → hover 1: 평소엔 은은하게 두고 마우스를 올리면 눌러도 되는 것을 드러낸다
//   · `[data-close-button]`을 세 번 쓴 것은 종류별 sonner 규칙보다 specificity를 높이려는 것이다
//   · 토스트 `padding-right`: 긴 메시지가 X와 겹치지 않게 오른쪽 여백을 둔다
const TOAST_TRANSLUCENT_CSS = `
[data-sonner-toaster] [data-sonner-toast][data-styled="true"] {
  background: color-mix(in srgb, var(--normal-bg) 30%, transparent);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  padding-right: 36px;
}
[data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-close-button][data-close-button][data-close-button] {
  left: auto;
  right: 8px;
  top: 8px;
  transform: none;
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  color: inherit;
  opacity: 0.6;
}
[data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-close-button][data-close-button][data-close-button]:hover {
  background: transparent;
  opacity: 1;
}
${(["success", "info", "warning", "error"] as const)
  .map(
    (type) => `[data-sonner-toaster] [data-sonner-toast][data-rich-colors="true"][data-type="${type}"] {
  background: color-mix(in srgb, var(--${type}-bg) 30%, transparent);
}`,
  )
  .join("\n")}
`;

export function ToastProvider({ theme = "light" }: { theme?: ToasterProps["theme"] }) {
  return (
    <>
      <style>{TOAST_TRANSLUCENT_CSS}</style>
      <Toaster theme={theme} position="top-center" richColors closeButton />
    </>
  );
}
