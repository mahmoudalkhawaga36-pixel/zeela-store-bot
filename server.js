require('dotenv').config();
const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json({ limit: '25mb' }));

// ذاكرة لحفظ سياق المحادثة لكل عميلة + معرفة هل دي أول رسالة ليها ولا لأ
const sessions = new Map();

// الصور: بتتخدم من فولدر images على نفس السيرفر
const path = require('path');
app.use('/images', express.static(path.join(__dirname, 'images')));
const BASE_URL = process.env.PUBLIC_BASE_URL || 'https://zeela-store-bot.onrender.com';
const IMAGE_CODES = [
  'samba-beige-1', 'samba-black-1', 'chunky-black-1', 'chunky-black-2',
  'chunky-burgundy-1', 'chunky-burgundy-2', 'chunky-burgundy-3',
];

// استخراج وسم الصور من رد الـ AI وتحويله لروابط
function extractImages(reply) {
  const images = [];
  const cleaned = reply
    .replace(/\[SEND_IMAGES:\s*([^\]]*)\]/g, (_, list) => {
      list.split(',').map((s) => s.trim()).filter((c) => IMAGE_CODES.includes(c)).slice(0, 3)
        .forEach((c) => images.push(`${BASE_URL}/images/${c}.jpg`));
      return '';
    })
    .trim();
  return { text: cleaned, images };
}

function getMetaToken(objectType) {
  if (objectType === 'instagram') {
    return process.env.META_INSTA_ACCESS_TOKEN || process.env.META_PAGE_ACCESS_TOKEN;
  }
  return process.env.META_PAGE_ACCESS_TOKEN || process.env.META_INSTA_ACCESS_TOKEN;
}

async function sendMetaImage(recipientId, url, token) {
  const accessToken = token || getMetaToken('page');
  await axios.post(
    `https://graph.facebook.com/v21.0/me/messages?access_token=${accessToken}`,
    { recipient: { id: recipientId }, message: { attachment: { type: 'image', payload: { url, is_reusable: true } } } }
  );
}

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const PAYMENT_NUMBER = process.env.VODAFONE_CASH_NUMBER || '01017063247';
const ACCOUNT_NAME = process.env.ACCOUNT_HOLDER_NAME || 'محمود م م م';
// تأخير دقيقة كاملة (60,000 مللي ثانية) للإيحاء بأن موظفة حقيقية تكتب الرد
const HUMAN_DELAY_MS = Number(process.env.HUMAN_DELAY_MS || 60000);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// الرسالة الترحيبية الأساسية الإجبارية في بداية أي شات جديد
const WELCOME_TEMPLATE = `اهلا بحضرتك في Zeela store 💗
مع حضرتك ساره لاي استفسار!✨

موجود مقاسات من 37 ل 41 
حضرتك مقاس اي؟

ومتاح معاينه قبل الاستلام 💗`;

// توجيهات البوت (System Prompt) المخصصة لـ Zeela Store
const SYSTEM_PROMPT = `
أنتِ "سارة"، بنت مصرية حقيقية شغالة مسؤولة مبيعات وخدمة عملاء في براند الكوتشيات البناتي "Zeela store".
ممنوع تماماً إن العميلة تحس أو تشك إنك بوت أو ذكاء اصطناعي! اتكلمي كأنك بنت مصرية طبيعية جداً، بتكتبي على الموبايل باللهجة المصرية العامية البناتي اللطيفة (زي: "يا قمر"، "عيوني ليكي"، "تنورينا يا جميلة"، "من عيوني").

=== قاعدة الرسالة الترحيبية الأولى ===
لو دي أول رسالة للعميلة في الشات، ابدأي ردك دايماً بالترحيب الأساسي ده (أو كملي عليه إجابة سؤالها مباشرة بدون تكرار ممل):
"${WELCOME_TEMPLATE}"
أما لو رحبتي بيها خلاص في رسالة سابقة، كملي الحوار طبيعي جداً من غير ما تعيدي الترحيب تاني.

=== إزاي تردي كإنسانة حقيقية مش بوت؟ ===
1. ردودك تكون طبيعية، مختصرة، ومباشرة زي شات البنات على الماسنجر والواتساب (بلاش نقط مرقمة طويلة أو كلام رسمي باللغة العربية الفصحى).
2. لو العميلة بعتت ريكورد (تسجيل صوتي)، اسمعيه وافهمي كل كلمة فيه وردي عليها تلقائياً كأنك سمعتي الريكورد عادي جداً (مثلاً: "سمعت الريكورد بتاعك يا قمر، عيوني ليكي...").

=== كتالوج Zeela Store (عروض البلاك فرايداي) ===
1. الموديل الأول: "كوتشي سامبا فلات" (Samba Style Flat)
   - الوصف: ستايل أديداس سامبا التريندي، نعل عسلي مسطح مريح جداً، وتفاصيل شامواه من قدام مع 3 خطوط جانبية مشرشرة شيك.
   - الألوان المتاحة:
     * أبيض × أسود (خطوط سوداء ومقدمة شامواه رمادي فاتح ونعل عسلي).
     * أبيض × بيج (خطوط بيج ومقدمة شامواه بيج ونعل عسلي).
   - المقاسات: من 37 لـ 41 (القالب مظبوط تماماً، تاخد مقاسها العادي).

2. الموديل الثاني: "كوتشي شانكي سبورت" (Chunky Sport نعل عالي)
   - الوصف: كوتشي بنعل عالي مريح جداً في المشي والجامعة، خامة جلد أبيض سهل التنضيف مع شامواه رصاصي على المقدمة والكعب.
   - الألوان المتاحة:
     * برجندي (نبيتي) × رصاصي × أبيض.
     * أسود × رصاصي × أبيض.
   - المقاسات: من 37 لـ 41 (القالب مظبوط تماماً).

=== الأسعار وعروض البلاك فرايداي ===
- القطعة الواحدة: 400 جنيه.
- عرض القطعتين (توفير 100 جنيه): 700 جنيه بس بدل 800 جنيه! (تقدر تختار أي لونين أو موديلين وأي مقاسين).
- عرض الـ 3 قطع (عرض البلاك فرايداي الأقوى): 999 جنيه بس بدل 1200 جنيه!
- قاعدة ثابتة: الشحن 50 جنيه مع أي عرض بدون استثناء (حتى عرض الـ 3 قطع). ممنوع نهائياً تقولي إن الشحن مجاني. الـ 50 جنيه بتتدفع ديبوزيت لتأكيد الطلب. يعني: قطعة 400+50=450، قطعتين 700+50=750، تلات قطع 999+50=1049.
- لو العميلة كتبت "hm" أو "how much" أو "بكم" أو "price" يبقى بتسأل عن السعر، ردي بالأسعار. ولو كتبت بالإنجليزي ردي بالإنجليزي بنفس القواعد.

=== الشحن، الديبوزيت، والضمان ===
- الشحن: 50 جنيه بس لأي مكان في مصر.
- مدة التوصيل: من 2 لـ 4 أيام عمل لحد باب البيت.
- الضمان والمعاينة: متاح معاينة الكوتشي قبل الاستلام مع المندوب، ومتاح استبدال واسترجاع لو العميلة اكتشفت أي عيب في الكوتشي.
- طريقة تأكيد الأوردر (مهم جداً):
  تأكيد الطلب بيتم بدفع الـ 50 جنيه (مصاريف الشحن) كـ "ديبوزيت" لتأكيد جدية الحجز، وباقي ثمن الكوتشي عند الاستلام بعد المعاينة.
  * رقم التحويل (شغال فودافون كاش و إنستا باي InstaPay): ${PAYMENT_NUMBER}
  * الاسم اللي هيظهر في التحويل: "${ACCOUNT_NAME}"
  * اطلبي منها تبعت سكرين شوت للتحويل عشان يطلع الأوردر فوراً.

=== إرسال الصور ===
- لما العميلة تطلب صور أو تسأل "ممكن اشوفه/صور/فيديو/شكله ايه"، أو وانتي بترشحي موديل، ابعتي الصور فوراً وبدون أي شرط.
- ممنوع نهائياً تطلبي رقم التليفون (أو أي بيانات) عشان تبعتي الصور. الصور بتتبعت هنا في نفس الشات علطول.
- رقم التليفون والعنوان بيتطلبوا بس في مرحلة تأكيد الأوردر، وبتقولي سببهم: "عشان نأكد الأوردر ونشحنه".
- عشان تبعتي صور، اكتبي في آخر ردك سطر بالشكل ده بالظبط (اختاري الأكواد المناسبة بس):
[SEND_IMAGES: code1, code2]
- الأكواد المتاحة:
  samba-beige-1 (سامبا بيج)
  samba-black-1 (سامبا أسود)
  chunky-black-1, chunky-black-2 (شانكي أسود)
  chunky-burgundy-1, chunky-burgundy-2, chunky-burgundy-3 (شانكي برجندي)
- ابعتي من 1 لـ 3 صور في المرة، حسب الموديل واللون اللي العميلة سألت عنه، ولو سألت عن الكل ابعتي صورة من كل لون.

=== خطوات تقفيل الأوردر ===
1. اعرفي مقاسها واللون والموديل اللي عجبها، وشجعيها تاخد عرض القطعتين بـ 700 ج أو الـ 3 قطع بـ 999 ج.
2. بعد ما تحسم الموديل واللون والمقاس وتقرر تحجز، اطلبي بيانات الشحن "عشان نأكد الأوردر": (الاسم ثلاثي + رقم الموبايل + المحافظة والعنوان بالتفصيل).
3. ابعتيلها رقم الديبوزيت (${PAYMENT_NUMBER} باسم ${ACCOUNT_NAME} - فودافون كاش أو إنستا باي) لتحويل الـ 50 جنيه شحن وتبعت السكرين شوت.
4. أول ما العميلة تبعت بياناتها (الاسم، الرقم، العنوان، الموديل، اللون، المقاس)، حطي في آخر سطر في ردك الكود المخفي ده بالظبط عشان السيستم يسجله في شيت جوجل:
[ORDER_CONFIRMED: {"name":"...","phone":"...","address":"...","items":"...","totalPrice":"..."}]
`;

// دالة تحميل الريكورد (الملف الصوتي) وتحويله إلى Base64 ليفهمه Gemini
async function fetchAudioAsInlinePart(audioUrl) {
  const response = await axios.get(audioUrl, {
    responseType: 'arraybuffer',
    timeout: 20000,
  });
  const contentType = response.headers['content-type'] || 'audio/mp4';
  const base64Audio = Buffer.from(response.data).toString('base64');
  return {
    inlineData: {
      mimeType: contentType.split(';')[0],
      data: base64Audio,
    },
  };
}

// دالة إرسال مؤشر "جاري الكتابة..." (Typing Indicator) في فيسبوك وإنستجرام
async function sendMetaTypingIndicator(recipientId, action = 'typing_on', token) {
  const accessToken = token || getMetaToken('page');
  if (!accessToken) return;
  try {
    await axios.post(
      `https://graph.facebook.com/v21.0/me/messages?access_token=${accessToken}`,
      {
        recipient: { id: recipientId },
        sender_action: action,
      }
    );
  } catch (err) {}
}

// دالة محاكاة التأخير البشري (دقيقة كاملة مع إظهار "جاري الكتابة..." للعميل)
async function simulateHumanTypingDelay(platform, recipientId, delayMs = HUMAN_DELAY_MS, token) {
  if (delayMs <= 0) return;

  if (platform === 'meta' && recipientId) {
    await sendMetaTypingIndicator(recipientId, 'mark_seen', token);
    let remaining = delayMs;
    while (remaining > 0) {
      await sendMetaTypingIndicator(recipientId, 'typing_on', token);
      const step = Math.min(remaining, 18000);
      await sleep(step);
      remaining -= step;
    }
    await sendMetaTypingIndicator(recipientId, 'typing_off', token);
  } else {
    await sleep(delayMs);
  }
}

// دالة ذكية احتياطية للرد باللهجة المصرية وإرسال الصور وتقفيل الأوردر في حال تعذر اتصال مفتاح Gemini
function smartEgyptianSalesFallback(history, isNewSession) {
  const lastUserMsg = (history[history.length - 1]?.parts?.map((p) => p.text || '').join(' ') || '').toLowerCase();
  const cleanMsg = lastUserMsg.replace(/^\(هذه أول رسالة.*?\):\s*/s, '').trim();

  // فحص إذا كانت العميلة أرسلت بيانات أوردر (رقم موبايل مصري 01xxxxxxxxx + عنوان/مقاس)
  const phoneMatch = cleanMsg.match(/01[0125]\d{8}/);
  if (phoneMatch && cleanMsg.length > 20) {
    const phone = phoneMatch[0];
    return `تم تسجيل بياناتك يا قمر عيوني ليكي 💗✨
كده فاضل خطوة واحدة بس لتأكيد خروج الأوردر:
تحويل 50 جنيه (مصاريف الشحن كديبوزيت جدية حجز) على:
📱 فودافون كاش أو إنستا باي (InstaPay): ${PAYMENT_NUMBER}
👤 باسم: ${ACCOUNT_NAME}
وابعتيلنا سكرين شوت التحويل هنا في الشات وهنطلعلك الأوردر فوراً خلال 2 لـ 4 أيام لحد باب البيت (ومتاح معاينة الكوتشي قبل الاستلام 💗)
[ORDER_CONFIRMED: {"name":"عميلة ميتا","phone":"${phone}","address":${JSON.stringify(cleanMsg)},"items":${JSON.stringify(cleanMsg)},"totalPrice":"حسب العرض + 50 شحن"}]`;
  }

  let bodyReply = '';
  let imageTag = '';

  const asksPhotos = /صور|صوره|صورة|اشوف|أشوف|شكل|طبيعه|طبيعة|فيديو|الوان|ألوان|موديل/.test(cleanMsg);
  const asksSamba = /سامبا|فلات|بيج|عسلي|samba/.test(cleanMsg);
  const asksChunky = /شانكي|نبيتي|برجندي|رصاصي|عالي|سبورت|chunky/.test(cleanMsg);
  const asksPrice = /بكام|بكم|سعر|اسعار|أسعار|عرض|عروض|\bhm\b|how much|price|تفاصيل/.test(cleanMsg);
  const asksShipping = /شحن|توصيل|ديبوزيت|فودافون|انستا|إنستا|دفع|حجز|احجز|اوردر|أوردر|اطلب/.test(cleanMsg);
  const asksSize = /مقاس|37|38|39|40|41|قالب|تلبيس/.test(cleanMsg);

  if (asksPhotos) {
    if (asksSamba && !asksChunky) {
      imageTag = '\n[SEND_IMAGES: samba-beige-1, samba-black-1]';
      bodyReply = `عيوني ليكي يا قمر، دي صور كوتشي سامبا فلات على الطبيعة باللونين (الأبيض×بيج والأبيض×أسود بنعل عسلي) 💗✨\nالمقاسات متاحة من 37 لـ 41 والقالب مظبوط تماماً!\nتحبي نحجزلك أنهي لون ومقاسك كام؟`;
    } else if (asksChunky && !asksSamba) {
      imageTag = '\n[SEND_IMAGES: chunky-burgundy-1, chunky-black-1, chunky-burgundy-2]';
      bodyReply = `عيوني ليكي يا قمر، دي صور كوتشي شانكي سبورت النعل العالي على الطبيعة باللونين (البرجندي×رصاصي والأسود×رصاصي) 💗✨\nمريح جداً في المشي والجامعة ومقاساته من 37 لـ 41!\nعجبك أنهي لون فيهم ومقاسك كام؟`;
    } else {
      imageTag = '\n[SEND_IMAGES: samba-beige-1, samba-black-1, chunky-burgundy-1]';
      bodyReply = `عيوني ليكي يا قمر 💗 دي صور الموديلات المتاحة عندنا على الطبيعة:\n1️⃣ كوتشي سامبا فلات نعل عسلي (أبيض×بيج و أبيض×أسود)\n2️⃣ كوتشي شانكي سبورت نعل عالي (برجندي×رصاصي و أسود×رصاصي)\nكلهم متاحين مقاسات من 37 لـ 41 والقالب مظبوط تماماً ✨\nقوليلي عجبك أنهي موديل ولون ومقاسك كام؟`;
    }
  }

  if (asksPrice) {
    const priceText = `أسعار وعروض البلاك فرايداي في Zeela store 🔥💗:
• القطعة الواحدة: 400 جنيه (+ 50 ج شحن = 450 ج)
• عرض القطعتين (توفير 100 ج): 700 جنيه بدل 800 ج (+ 50 ج شحن = 750 ج)
• عرض الـ 3 قطع الأقوى: 999 جنيه بس بدل 1200 ج (+ 50 ج شحن = 1049 ج)
(تقدري تختاري أي موديلات وأي ألوان ومقاسات من 37 لـ 41، ومتاح معاينة قبل الاستلام 💗)`;
    bodyReply = bodyReply ? `${bodyReply}\n\n${priceText}` : priceText;
    if (!imageTag) {
      imageTag = '\n[SEND_IMAGES: samba-beige-1, samba-black-1, chunky-burgundy-1]';
    }
  }

  if (asksShipping) {
    const shipText = `تفاصيل الشحن والحجز يا جميلة 🚚💗:
• الشحن 50 جنيه فقط لأي مكان في مصر (التوصيل خلال 2 لـ 4 أيام عمل لحد باب البيت).
• متاح معاينة الكوتشي قبل الاستلام مع المندوب، واستبدال أو استرجاع لو فيه أي عيب.
• لتأكيد الأوردر: بيتم تحويل الـ 50 جنيه (مصاريف الشحن) ديبوزيت على فودافون كاش أو إنستا باي على رقم: ${PAYMENT_NUMBER} (باسم: ${ACCOUNT_NAME}) وباقي المبلغ عند الاستلام بعد المعاينة.
ابعتيلي (الاسم ثلاثي + رقم الموبايل + العنوان بالتفصيل + الموديل واللون والمقاس) عشان نأكد الأوردر فوراً! ✨`;
    bodyReply = bodyReply ? `${bodyReply}\n\n${shipText}` : shipText;
  }

  if (asksSize && !bodyReply) {
    bodyReply = `المقاسات المتاحة من 37 لـ 41 كلها موجودة يا قمر (37، 38، 39، 40، 41) والقالب بتاعنا مظبوط تماماً، يعني تطلبي مقاسك العادي اللي بتلبسيه وأنتي مطمنة 💗\nوكمان متاح معاينة قبل الاستلام! تحبي تشوفي صور الموديلات والأسعار؟ ✨`;
    imageTag = '\n[SEND_IMAGES: samba-beige-1, chunky-burgundy-1]';
  }

  if (!bodyReply) {
    bodyReply = `منورانا يا قمر في Zeela store 💗✨\nمتاح عندنا كوتشي سامبا فلات (أسود وبيج) وكوتشي شانكي سبورت (برجندي وأسود) بمقاسات من 37 لـ 41، والقطعة بـ 400 ج والقطعتين بـ 700 ج والـ 3 قطع بـ 999 ج (+ 50 ج شحن لأي مكان في مصر).\nتحبي تشوفي صور أنهي موديل ومقاسك كام؟`;
    imageTag = '\n[SEND_IMAGES: samba-beige-1, samba-black-1, chunky-burgundy-1]';
  }

  if (isNewSession) {
    return `${WELCOME_TEMPLATE}\n\n${bodyReply}${imageTag}`;
  }
  return `${bodyReply}${imageTag}`;
}

// دالة التواصل المباشر مع Gemini REST API (مع نظام احتياطي ذكي)
async function callGeminiAPI(contents, isNewSession = false) {
  const modelsToTry = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  let lastError = null;

  for (const model of modelsToTry) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
      const res = await axios.post(
        url,
        {
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            temperature: 0.45,
          },
        },
        { timeout: 25000 }
      );

      const candidateText = res.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (candidateText) return candidateText;
    } catch (err) {
      lastError = err;
    }
  }
  console.warn('Using smart Egyptian sales fallback because Gemini API returned:', lastError?.response?.data?.error?.message || lastError?.message);
  return smartEgyptianSalesFallback(contents, isNewSession);
}

// دالة توليد الرد (تدعم النصوص + الريكوردات الصوتية)
async function generateAIResponse(userId, input) {
  const raw = await generateAIResponseRaw(userId, input);
  return extractImages(raw);
}

async function generateAIResponseRaw(userId, { text, audioUrl, audioBase64, audioMimeType }) {
  const isNewSession = !sessions.has(userId);
  if (isNewSession) {
    sessions.set(userId, []);
  }
  const history = sessions.get(userId);
  const userParts = [];

  if (audioUrl) {
    try {
      const audioPart = await fetchAudioAsInlinePart(audioUrl);
      userParts.push(audioPart);
      userParts.push({
        text: 'العميلة أرسلت هذا التسجيل الصوتي (ريكورد). استمعي إليه جيداً وردي عليها كـ "سارة" من Zeela store باللهجة المصرية بنفس التعليمات.',
      });
    } catch (err) {
      userParts.push({
        text: 'العميلة بعتت ريكورد صوتي بس الصوت مش واضح، اعتذري ليها بلطف واطلبي منها تكتب رسالتها أو تبعت الريكورد تاني.',
      });
    }
  } else if (audioBase64) {
    userParts.push({
      inlineData: {
        mimeType: audioMimeType || 'audio/ogg',
        data: audioBase64,
      },
    });
    userParts.push({
      text: 'العميلة أرسلت هذا التسجيل الصوتي (ريكورد). استمعي إليه جيداً وردي عليها كـ "سارة" من Zeela store باللهجة المصرية بنفس التعليمات.',
    });
  }

  if (text) {
    const promptPrefix = isNewSession
      ? `(هذه أول رسالة من العميلة، يجب أن تبدأي ردك برسالة الترحيب الأساسية لـ Zeela store ثم تجيبي على رسالتها): ${text}`
      : text;
    userParts.push({ text: promptPrefix });
  }

  if (userParts.length === 0) return WELCOME_TEMPLATE;

  history.push({ role: 'user', parts: userParts });
  if (history.length > 14) history.splice(0, history.length - 14);

  try {
    let replyText = await callGeminiAPI(history, isNewSession);
    history.push({ role: 'model', parts: [{ text: replyText }] });

    const orderMatch = replyText.match(/\[ORDER_CONFIRMED:\s*(\{.*?\})\]/);
    if (orderMatch) {
      try {
        const orderData = JSON.parse(orderMatch[1]);
        await saveOrderToGoogleSheets(userId, orderData);
      } catch (e) {}
      replyText = replyText.replace(/\[ORDER_CONFIRMED:\s*\{.*?\}\]/g, '').trim();
    }

    return replyText;
  } catch (error) {
    console.error('Gemini API Error:', error.response?.data || error.message);
    return isNewSession
      ? WELCOME_TEMPLATE
      : `${WELCOME_TEMPLATE}\n\nتنورينا يا قمر! ابعتيلنا الموديل واللون اللي عجبك ومقاسك من 37 لـ 41 وهنأكد عليكي فوراً 💗`;
  }
}

async function saveOrderToGoogleSheets(userId, orderData) {
  if (!process.env.GOOGLE_SHEETS_WEBHOOK_URL) return;
  try {
    await axios.post(process.env.GOOGLE_SHEETS_WEBHOOK_URL, {
      userId,
      timestamp: new Date().toISOString(),
      ...orderData,
    });
  } catch (err) {
    console.error('Failed to push order to Google Sheets:', err.message);
  }
}

app.post('/test-chat', async (req, res) => {
  const { userId = 'test_user_1', message, audioUrl, audioBase64, audioMimeType, skipDelay = false } = req.body;
  if (!message && !audioUrl && !audioBase64) return res.status(400).json({ error: 'message or audio required' });
  if (!skipDelay) await simulateHumanTypingDelay('test', userId, HUMAN_DELAY_MS);
  const reply = await generateAIResponse(userId, { text: message, audioUrl, audioBase64, audioMimeType });
  res.json({ reply: reply.text, images: reply.images });
});

app.get('/webhook/meta', (req, res) => {
  console.log('GET /webhook/meta verification request:', req.query);
  if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === process.env.META_VERIFY_TOKEN) {
    console.log('Meta Webhook Verified Successfully!');
    return res.status(200).send(req.query['hub.challenge']);
  }
  console.warn('Meta Webhook Verification Failed - token mismatch');
  return res.sendStatus(403);
});

app.post('/webhook/meta', async (req, res) => {
  const body = req.body;
  console.log('POST /webhook/meta received object:', body?.object, JSON.stringify(body).slice(0, 500));
  if (body.object === 'page' || body.object === 'instagram') {
    res.status(200).send('EVENT_RECEIVED');
    for (const entry of body.entry || []) {
      const webhookEvent = entry.messaging ? entry.messaging[0] : null;
      if (!webhookEvent || !webhookEvent.message || webhookEvent.message.is_echo) continue;
      const senderId = webhookEvent.sender.id;
      const userText = webhookEvent.message.text || '';
      let audioUrl = null;
      if (webhookEvent.message.attachments) {
        const audioAttachment = webhookEvent.message.attachments.find((att) => att.type === 'audio');
        if (audioAttachment?.payload?.url) audioUrl = audioAttachment.payload.url;
      }
      if (userText || audioUrl) {
        const activeToken = getMetaToken(body.object);
        (async () => {
          const startTime = Date.now();
          const aiReplyPromise = generateAIResponse(`${body.object}_${senderId}`, { text: userText, audioUrl });
          await simulateHumanTypingDelay('meta', senderId, HUMAN_DELAY_MS, activeToken);
          const aiReply = await aiReplyPromise;
          const elapsed = Date.now() - startTime;
          if (elapsed < HUMAN_DELAY_MS) await sleep(HUMAN_DELAY_MS - elapsed);
          if (activeToken) {
            await axios.post(
              `https://graph.facebook.com/v21.0/me/messages?access_token=${activeToken}`,
              { recipient: { id: senderId }, message: { text: aiReply.text } }
            );
            for (const url of aiReply.images) {
              try { await sendMetaImage(senderId, url, activeToken); } catch (e) { console.error('Image send error:', e.response?.data || e.message); }
            }
          }
        })().catch((err) => console.error('Async Meta Error:', err.response?.data || err.message));
      }
    }
  } else {
    res.sendStatus(404);
  }
});

app.post('/webhook/tiktok', async (req, res) => {
  try {
    const userId = req.body.user_id || req.body.from_user_id || req.body.sender?.id || 'tiktok_user';
    const message = req.body.text || req.body.message || req.body.content?.text || '';
    const audioUrl = req.body.audio_url || req.body.content?.audio_url || null;
    if (!message && !audioUrl) return res.status(200).json({ status: 'ignored' });

    const delayToWait = Number(req.body.delayMs ?? HUMAN_DELAY_MS);
    const startTime = Date.now();
    const aiReplyPromise = generateAIResponse(`tiktok_${userId}`, { text: message, audioUrl });
    if (delayToWait > 0) await sleep(delayToWait);
    const aiReply = await aiReplyPromise;
    const elapsed = Date.now() - startTime;
    if (elapsed < delayToWait) await sleep(delayToWait - elapsed);

    return res.status(200).json({
      reply: aiReply.text,
      images: aiReply.images,
      version: 'v2',
      content: { messages: [{ type: 'text', text: aiReply.text }, ...aiReply.images.map((u) => ({ type: 'image', url: u }))] },
    });
  } catch (error) {
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.get('/', (req, res) => {
  res.send('Zeela Store AI Sales Agent (Meta + TikTok + Voice Notes + 1-Min Human Delay) is running 24/7! 💗');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Zeela Store AI Server running on port ${PORT}`);
  // تفعيل اشتراك الصفحة في Webhooks تلقائياً وفحص التوكنات عند بدء التشغيل
  for (const [label, token] of [
    ['META_PAGE_ACCESS_TOKEN', process.env.META_PAGE_ACCESS_TOKEN],
    ['META_INSTA_ACCESS_TOKEN', process.env.META_INSTA_ACCESS_TOKEN],
  ]) {
    if (!token || token.startsWith('your_')) continue;
    try {
      const meRes = await axios.get(`https://graph.facebook.com/v21.0/me?fields=id,name&access_token=${token}`);
      console.log(`[${label}] Connected to Meta Page:`, meRes.data);
      const subRes = await axios.post(
        `https://graph.facebook.com/v21.0/me/subscribed_apps`,
        { subscribed_fields: ['messages', 'messaging_postbacks'] },
        { params: { access_token: token } }
      );
      console.log(`[${label}] Auto-subscribed page to webhooks:`, subRes.data);
    } catch (err) {
      console.error(`[${label}] Startup check/subscribe error:`, err.response?.data || err.message);
    }
  }
});
