(function () {
  "use strict";

  // ক্লায়েন্ট WhatsApp ও ৩টি Facebook পেজের লিংক (Facebook পেজ তৈরি হলে আনকমেন্ট করে লিংক বসান)
  var CLIENT_WHATSAPP = '8801700919989';
  /*
  var FB_PAGES = {
    physio: 'https://www.facebook.com/FB_PAGE_1',
    homePhysio: 'https://www.facebook.com/FB_PAGE_2',
    nursing: 'https://www.facebook.com/FB_PAGE_3'
  };
  */

  var STORAGE_KEY = 'sadi_bookings_v1';
  var currentLang = localStorage.getItem('sadi_lang') === 'en' ? 'en' : 'bn';

  function getDhakaToday() {
    try {
      var fmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hour12: false
      });
      var parts = fmt.formatToParts(new Date());
      var m = {};
      parts.forEach(function (p) { m[p.type] = p.value; });
      return { ymd: m.year + '-' + m.month + '-' + m.day, hour: parseInt(m.hour, 10) };
    } catch (e) {
      var d = new Date(Date.now() + 6 * 3600 * 1000);
      return { ymd: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
    }
  }

  function applyLang() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll('[data-bn][data-en]').forEach(function (el) {
      var txt = el.getAttribute(currentLang === 'en' ? 'data-en' : 'data-bn');
      if (txt !== null) el.textContent = txt;
    });
    var langBtn = document.getElementById('lang-toggle');
    if (langBtn) langBtn.textContent = currentLang === 'en' ? 'বাংলা' : 'English';

    var stPill = document.getElementById('chamber-live-pill');
    if (stPill) {
      var h = getDhakaToday().hour;
      var openNow = h >= 15 && h < 23;
      if (currentLang === 'en') {
        stPill.textContent = openNow
          ? 'Chamber Open Now • Until 11:00 PM'
          : 'Chamber Hours: 3:00 PM – 11:00 PM (Mirpur-1)';
      } else {
        stPill.textContent = openNow
          ? 'চেম্বার এখন খোলা • রাত ১১টা পর্যন্ত'
          : 'রোগী দেখার সময়: প্রতিদিন বিকাল ৩:০০ – রাত ১১:০০';
      }
    }
  }

  function loadBookings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveBookings(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function init() {
    var dhaka = getDhakaToday();

    /* Facebook links (পরে লাইভ পেজ লিংক এলে চালু করা হবে)
    document.querySelectorAll('[data-fb]').forEach(function (a) {
      var key = a.getAttribute('data-fb');
      if (FB_PAGES[key]) a.href = FB_PAGES[key];
    });
    */

    // Mobile drawer
    var mBtn = document.getElementById('menu-toggle');
    var mNav = document.getElementById('mobile-nav');
    if (mBtn && mNav) {
      mBtn.addEventListener('click', function () {
        var open = mNav.hidden;
        mNav.hidden = !open;
        mBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    // Language toggle
    document.getElementById('lang-toggle')?.addEventListener('click', function () {
      currentLang = currentLang === 'bn' ? 'en' : 'bn';
      localStorage.setItem('sadi_lang', currentLang);
      applyLang();
    });

    // Default date min on booking date pickers
    document.querySelectorAll('input[type="date"]').forEach(function (inp) {
      inp.min = dhaka.ymd;
      if (!inp.value) inp.value = dhaka.ymd;
    });

    // Unified Booking Form submission -> localStorage token + WhatsApp prefill with Service & Source page
    document.querySelectorAll('.sadi-booking-form').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var err = form.querySelector('.form-error');
        var ok = form.querySelector('.booking-confirm');
        if (err) err.hidden = true;
        if (ok) ok.hidden = true;

        var svcName = form.getAttribute('data-service-bn') || 'সাদী হেলথ্ কেয়ার';
        var srcPage = form.getAttribute('data-source-page') || '/';
        var isEn = currentLang === 'en';

        var nameInp = form.querySelector('[name="patientName"]');
        var ageInp = form.querySelector('[name="age"]');
        var phoneInp = form.querySelector('[name="phone"]');
        var dateInp = form.querySelector('[name="prefDate"]');

        var pName = nameInp ? nameInp.value.trim() : '';
        var pAge = ageInp ? ageInp.value.trim() : '';
        var pPhone = phoneInp ? phoneInp.value.trim().replace(/\D+/g, '') : '';
        var pDate = dateInp ? dateInp.value : dhaka.ymd;

        if (pName.length < 2 || !pAge || pPhone.length < 10) {
          if (err) {
            err.textContent = isEn
              ? 'Please enter patient name, age, and a valid mobile number.'
              : 'অনুগ্রহ করে রোগীর নাম, বয়স এবং সঠিক মোবাইল নম্বর দিন।';
            err.hidden = false;
          }
          return;
        }

        var bookings = loadBookings();
        var seq = bookings.length + 1;
        var bookingId = 'SHC-' + dhaka.ymd.replace(/-/g, '').slice(4) + '-' + (seq < 10 ? '0' : '') + seq;

        var fields = [];
        form.querySelectorAll('[data-wa-label]').forEach(function (el) {
          var v = (el.value || '').trim();
          if (v) fields.push(el.getAttribute('data-wa-label') + ': ' + v);
        });

        bookings.push({ id: bookingId, service: svcName, source: srcPage, name: pName, phone: pPhone, date: pDate });
        saveBookings(bookings);

        if (ok) {
          ok.textContent = '';
          var strong = document.createElement('strong');
          strong.textContent = isEn ? 'Booking Request Saved (Demo): ' + bookingId : 'বুকিং নম্বর তৈরি হয়েছে (ডেমো): ' + bookingId;
          var p = document.createElement('div');
          p.style.marginTop = '4px';
          p.textContent = isEn
            ? 'Opening WhatsApp (01700-919989) with your request for ' + (form.getAttribute('data-service-en') || svcName) + '.'
            : 'WhatsApp (01700-919989)-এ আপনার অনুরোধ পাঠানো হচ্ছে...';
          ok.appendChild(strong);
          ok.appendChild(p);
          ok.hidden = false;
        }

        var waLines = [
          'আসসালামু আলাইকুম, সাদী হেলথ্ কেয়ার থেকে বুকিং করতে চাই।',
          'বুকিং নং: ' + bookingId,
          'সেবা: ' + svcName,
          'উৎস: ' + srcPage
        ].concat(fields);

        var waUrl = 'https://wa.me/' + CLIENT_WHATSAPP + '?text=' + encodeURIComponent(waLines.join('\n'));
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      });
    });

    // Interactive Problem Selector (Home page)
    var pTabs = document.querySelectorAll('.problem-tab');
    var pPanel = document.getElementById('problem-result');
    if (pTabs.length && pPanel) {
      var PROBLEM_GUIDE = {
        pain: {
          titleBn: 'কোমর, ঘাড় বা হাঁটু ব্যথা (পিএলআইডি / ফ্রোজেন শোল্ডার)',
          titleEn: 'Back, Neck, or Knee Pain (PLID / Frozen Shoulder)',
          descBn: 'ব্যাথা সহ চলাফেরা করা গেলে মিরপুর-১ চেম্বারে এসে ইলেকট্রোথেরাপি ও ম্যানুয়াল থেরাপি নেওয়া সবচেয়ে কার্যকর; বাসায় প্রয়োজন হলে হোম ভিজিট বুক করতে পারেন।',
          descEn: 'If mobile, visiting our Mirpur-1 clinic for electrotherapy & manual therapy is most effective; home visits are available when needed.',
          href: 'physiotherapy/',
          ctaBn: 'চেম্বার ফিজিও বুক করুন →',
          ctaEn: 'Book Clinic Physio →'
        },
        stroke: {
          titleBn: 'স্ট্রোক, প্যারালাইসিস বা চলাফেরায় অক্ষমতা',
          titleEn: 'Stroke, Paralysis, or Mobility Loss',
          descBn: 'স্ট্রোকের পর রোগীকে বাইরে আনা কঠিন হলে আমাদের ফিজিওথেরাপিস্ট বাসায় গিয়ে নিয়মিত নিউরো-রিহ্যাবিলিটেশন ও ব্যায়াম করান।',
          descEn: 'Our physiotherapist provides structured home neuro-rehabilitation and mobility exercises right at your home.',
          href: 'home-physio/',
          ctaBn: 'হোম ফিজিওথেরাপি বুক করুন →',
          ctaEn: 'Book Home Physio →'
        },
        postop: {
          titleBn: 'অপারেশন বা প্লাস্টার খোলার পর জয়েন্ট শক্ত হওয়া',
          titleEn: 'Post-Surgery or Post-Cast Joint Stiffness',
          descBn: 'চিকিৎসকের পরামর্শ অনুযায়ী নিরাপদ জয়েন্ট মোবিলাইজেশন ও মাংসপেশির শক্তি ফেরাতে চেম্বার অথবা বাসায় সেশন নিতে পারেন।',
          descEn: 'Safe range-of-motion and muscle strengthening supervised at our clinic or your home.',
          href: 'physiotherapy/',
          ctaBn: 'চেম্বার বা হোম সেশন দেখুন →',
          ctaEn: 'View Rehab Options →'
        },
        nursing: {
          titleBn: 'শয্যাশায়ী রোগী, ইনজেকশন, ক্যাথেটার বা ১২/২৪ ঘণ্টা কেয়ার',
          titleEn: 'Bedridden Care, Injections, Catheter, or 12/24h Caregiver',
          descBn: 'ইনজেকশন, স্যালাইন, ড্রেসিং, এনজি টিউব/ক্যাথেটার যত্ন এবং বয়স্ক রোগীর সার্বক্ষণিক দেখভালের জন্য বাসায় নার্সিং সেবা নিন।',
          descEn: 'Skilled home nursing procedures and 12/24-hour trained caregivers tailored for bedridden seniors.',
          href: 'nursing/',
          ctaBn: 'হোম নার্সিং বুক করুন →',
          ctaEn: 'Book Home Nursing →'
        }
      };

      function renderProblem(key) {
        var item = PROBLEM_GUIDE[key] || PROBLEM_GUIDE.pain;
        var isEn = currentLang === 'en';
        pTabs.forEach(function (t) {
          var active = t.getAttribute('data-problem') === key;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        pPanel.innerHTML = '';
        var h = document.createElement('h3');
        h.textContent = isEn ? item.titleEn : item.titleBn;
        var p = document.createElement('p');
        p.textContent = isEn ? item.descEn : item.descBn;
        var a = document.createElement('a');
        a.href = item.href;
        a.className = 'btn btn-orange';
        a.textContent = isEn ? item.ctaEn : item.ctaBn;
        pPanel.appendChild(h);
        pPanel.appendChild(p);
        pPanel.appendChild(a);
      }

      pTabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          renderProblem(tab.getAttribute('data-problem'));
        });
      });
      document.getElementById('lang-toggle')?.addEventListener('click', function () {
        var active = document.querySelector('.problem-tab.is-active');
        renderProblem(active ? active.getAttribute('data-problem') : 'pain');
      });
      renderProblem('pain');
    }

    // Blog Category Filter (/blog/)
    var bFilters = document.querySelectorAll('[data-blog-filter]');
    if (bFilters.length) {
      bFilters.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cat = btn.getAttribute('data-blog-filter');
          bFilters.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
          document.querySelectorAll('[data-blog-cat]').forEach(function (card) {
            card.hidden = !(cat === 'all' || card.getAttribute('data-blog-cat') === cat);
          });
        });
      });
    }

    applyLang();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
