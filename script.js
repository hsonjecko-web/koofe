const loginForm = document.getElementById('loginForm');
const loginCard = document.getElementById('loginCard');
const errorMsg = document.getElementById('error-msg');
const passwordInput = document.getElementById('password');

loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // كلمة المرور المطلوبة هي 002200
    if (passwordInput.value === "002200") {
        errorMsg.style.display = "none";
        
        // تأثير خروج فخم
        loginCard.style.opacity = "0";
        loginCard.style.transform = "scale(0.9) translateY(-20px)";
        loginCard.style.transition = "0.6s";

        setTimeout(() => {
            // الانتقال إلى ملف الداشبورد
            window.location.href = "dashboard.html"; 
        }, 600);

    } else {
        // إظهار الخطأ مع اهتزاز الكارت
        errorMsg.style.display = "block";
        loginCard.classList.add('shake');
        
        // مسح الباسورد الخاطئ
        passwordInput.value = "";
        
        // إزالة كلاس الاهتزاز لإعادة استخدامه
        setTimeout(() => {
            loginCard.classList.remove('shake');
        }, 400);
    }
});
