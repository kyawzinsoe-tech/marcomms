# Marcomm Portal Admin System

RSVP Admin စနစ်မှ Cloudflare Worker + D1 အတွက် ပြန်သုံးနိုင်အောင် ထုတ်ထားသော source package ဖြစ်ပါသည်။

## ပါဝင်သောစနစ်

- Corporate email + password ဖြင့် ဝင်ခြင်း
- Authenticator MFA၊ recovery codes နှင့် Passkey
- Forgot Password မှ email သို့ တစ်ကြိမ်သုံး link ပို့ခြင်း (မိနစ် ၃၀)
- Super Admin က account အသစ်ဖန်တီးခြင်း၊ password reset link ပို့ခြင်း၊ MFA reset လုပ်ခြင်း
- Session expiry၊ rate limiting၊ audit log နှင့် sign-in history
- Admin role နှင့် scope စစ်ဆေးရန် server-side helper

## Password reset လုပ်ပုံ

1. Admin login စာမျက်နှာမှ **Forgot password?** ကိုနှိပ်ပြီး corporate email ထည့်ပါ။
2. Email ထဲက link ကိုဖွင့်၍ password အသစ်သတ်မှတ်ပါ။ Link သည် မိနစ် ၃၀ အတွင်း တစ်ကြိမ်သာသုံးနိုင်ပါသည်။
3. Password အသစ်ဖြင့် ပြန်ဝင်ပြီး MFA ကို အတည်ပြုပါ။
4. Email မရလျှင် Super Admin က **Admin accounts → Send password reset** ဖြင့် ပို့နိုင်ပါသည်။ MFA ပျောက်ဆုံးလျှင် အခြား Super Admin က **Reset MFA** လုပ်ပေးနိုင်ပါသည်။

## Portal ချိတ်ဆက်ခြင်း

ဤ package သည် Cloudflare Worker နှင့် D1 ကို အသုံးပြုရန်ဖြစ်ပါသည်။ `README.md` တွင် setup၊ database၊ email binding၊ secret နှင့် ပထမ Super Admin ဖန်တီးပုံကို ဖော်ပြထားပါသည်။ Portal ၏ HTTPS domain နှင့် API origin ကို တူညီအောင် သတ်မှတ်ပါ။ ရှိပြီးသား Portal ကို အသုံးပြုနေပါက `/admin*` နှင့် `/api/admin/*` လမ်းကြောင်းများကိုသာ ချိတ်ဆက်ပါ။ Portal API တစ်ခုချင်းစီတွင် role/scope ကို server ဘက်မှ စစ်ဆေးရပါမည်။

လက်ရှိ live website သို့မဟုတ် database ကို ဤ package က မပြောင်းထားပါ။ Portal ၏ domain၊ email sender၊ D1 ID နှင့် သီးခြား secret များကို သတ်မှတ်ပြီးမှ deploy လုပ်ပါ။
