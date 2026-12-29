import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

// Việt hóa toàn bộ thông báo kiểm tra hợp lệ (validation) của các biểu mẫu HTML5
if (typeof document !== 'undefined') {
  document.addEventListener(
    'invalid',
    (e) => {
      const target = e.target;
      if (
        !(
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement
        )
      ) {
        return;
      }
      const v = target.validity;
      if (v.valueMissing) {
        target.setCustomValidity('Vui lòng nhập đầy đủ thông tin vào ô này.');
      } else if (v.typeMismatch) {
        if (target instanceof HTMLInputElement && target.type === 'email') {
          target.setCustomValidity('Vui lòng nhập đúng định dạng email (VD: ten@gmail.com).');
        } else if (target instanceof HTMLInputElement && target.type === 'url') {
          target.setCustomValidity('Vui lòng nhập đúng đường dẫn URL bắt đầu bằng https://');
        } else {
          target.setCustomValidity('Định dạng dữ liệu chưa hợp lệ.');
        }
      } else if (v.rangeUnderflow) {
        target.setCustomValidity('Giá trị nhập vào nhỏ hơn mức cho phép.');
      } else if (v.rangeOverflow) {
        target.setCustomValidity('Giá trị nhập vào vượt quá mức cho phép.');
      }
    },
    true
  );

  const clearValidity = (e: Event) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      target.setCustomValidity('');
    }
  };

  document.addEventListener('input', clearValidity, true);
  document.addEventListener('change', clearValidity, true);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
