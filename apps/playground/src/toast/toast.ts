import { toast } from "sonner";

// 타입 없는 기본 토스트(중립 안내). narae의 임시저장 복원 안내처럼 성공/실패로 분류하기
// 애매한 알림에 쓴다.
export function showToast(message: string, options?: ToastActionOptions) {
  toast(message, options);
}

/** 토스트 안의 동작 버튼 — 눌렀을 때만 실행한다. 선택 사항이라 생략하면 기존과 같다 */
export interface ToastActionOptions {
  /** 제목 아래 본문 */
  description?: string;
  /** 자동으로 닫히기까지의 밀리초. 없으면 sonner 기본값 */
  duration?: number;
  /** 결과 보기처럼 토스트에서 바로 이동하는 동작 */
  action?: { label: string; onClick: () => void };
  /** 같은 id의 토스트는 하나로 합쳐진다 — 같은 작업의 알림이 겹쳐 뜨지 않게 한다 */
  id?: string;
}

export function showSuccessToast(message: string, options?: ToastActionOptions) {
  toast.success(message, options);
}

export function showErrorToast(message: string, options?: ToastActionOptions) {
  toast.error(message, options);
}

/** 정보성 안내(파란색). 오류·경고가 아니라 "일부러 이렇게 했다"를 알릴 때 쓴다 */
export function showInfoToast(message: string, options?: ToastActionOptions) {
  toast.info(message, options);
}

export function showWarningToast(message: string, options?: ToastActionOptions) {
  toast.warning(message, options);
}
