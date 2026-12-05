/* Sélecteur de langue partagé — Español / English / Français
   Traduit les textes de la page sans toucher au HTML : chaque page déclare
   son dictionnaire avec I18N.add({ "texte original": {es:"…", fr:"…"} }).
   Le contenu généré en JavaScript est traduit lui aussi (MutationObserver). */
(function () {
  "use strict";

  var STORE = 'fr-course-lang';
  var LANGS = [
    { code: 'es', label: 'ES', name: 'Español' },
    { code: 'en', label: 'EN', name: 'English' },
    { code: 'fr', label: 'FR', name: 'Français' },
    { code: 'de', label: 'DE', name: 'Deutsch' },
    { code: 'ko', label: 'KO', name: '한국어' },
    { code: 'zh', label: 'ZH', name: '中文' }
  ];
  var CODES = LANGS.map(function (l) { return l.code; });

  var DICT = Object.create(null);   // texte original -> {es, en, fr}

  /* Textes communs à toutes les activités : portail d'accès, boutons, en-têtes.
     Chaque page n'a plus qu'à déclarer ce qui lui est propre. */
  var BASE = {
    /* pied de page : liens légaux */
    "Mentions légales et conditions d'utilisation": { es: "Aviso legal y términos de uso", en: "Legal notice and terms of use", de: "Impressum und Nutzungsbedingungen", zh: "法律声明与使用条款", ko: "법적 고지 및 이용 약관" },
    "Propriété intellectuelle": { es: "Propiedad intelectual", en: "Intellectual property", de: "Geistiges Eigentum", zh: "知识产权", ko: "지식재산권" },
    "Avis de confidentialité": { es: "Aviso de privacidad", en: "Privacy notice", de: "Datenschutzhinweis", zh: "隐私声明", ko: "개인정보 처리방침" },
    "Conditions d'achat": { es: "Condiciones de compra", en: "Purchase terms", de: "Kaufbedingungen", zh: "购买条款", ko: "구매 조건" },
    "Contact": { es: "Contacto", en: "Contact", de: "Kontakt", zh: "联系方式", ko: "문의" },
    /* portail d'accès */
    "🇫🇷 Welcome to your French learning journey": { es: "🇫🇷 Te damos la bienvenida a tu aprendizaje del francés", fr: "🇫🇷 Bienvenue dans votre apprentissage du français" },
    "Accès réservé": { es: "Acceso reservado", en: "Restricted access" },
    "Entre ton code et ton PIN pour accéder au site.": { es: "Escribe tu código y tu PIN para entrar al sitio.", en: "Enter your code and PIN to access the site." },
    "Entrer": { es: "Entrar", en: "Enter" },
    "Code ou PIN incorrect.": { es: "Código o PIN incorrecto.", en: "Wrong code or PIN." },
    "Code (ex. A1B2C3)": { es: "Código (ej. A1B2C3)", en: "Code (e.g. A1B2C3)" },
    "PIN (4 chiffres)": { es: "PIN (4 dígitos)", en: "PIN (4 digits)" },

    /* en-têtes récurrents */
    "How this lesson works": { es: "Cómo funciona esta lección", fr: "Comment fonctionne cette leçon" },
    "Language": { es: "Idioma", fr: "Langue" },
    "Focus": { es: "Enfoque", fr: "Objectif" },
    "Time": { es: "Duración", fr: "Durée" },
    "Source": { es: "Fuente", fr: "Source" },
    "Level": { es: "Nivel", fr: "Niveau" },

    /* boutons et retours */
    "Check my answers": { es: "Comprobar mis respuestas", fr: "Vérifier mes réponses" },
    "Check": { es: "Comprobar", fr: "Vérifier" },
    "Check the verbs": { es: "Comprobar los verbos", fr: "Vérifier les verbes" },
    "Show answers": { es: "Ver las respuestas", fr: "Voir les réponses" },
    "Show model answer": { es: "Ver respuesta modelo", fr: "Voir la réponse modèle" },
    "Show a model answer": { es: "Ver una respuesta modelo", fr: "Voir une réponse modèle" },
    "Show model answers": { es: "Ver las respuestas modelo", fr: "Voir les réponses modèles" },
    "Model answer": { es: "Respuesta modelo", fr: "Réponse modèle" },
    "Model answers": { es: "Respuestas modelo", fr: "Réponses modèles" },
    "Model:": { es: "Modelo:", fr: "Modèle :" },
    "Given": { es: "Ejemplo dado", fr: "Donné" },
    "correct": { es: "correctas", fr: "bonnes réponses" },
    "Continue →": { es: "Continuar →", fr: "Continuer →" },
    "Restart practice": { es: "Reiniciar la práctica", fr: "Recommencer la pratique" },
    "🔊 Listen": { es: "🔊 Escuchar", fr: "🔊 Écouter" },
    "🔊 Read it aloud": { es: "🔊 Leer en voz alta", fr: "🔊 Lire à voix haute" },
    "Vérifier": { es: "Comprobar", en: "Check" },

    /* el texto de una escucha se enseña sólo cuando el alumno lo pide */
    "\uD83D\uDC41\uFE0F Voir le texte": { es: "\uD83D\uDC41\uFE0F Ver el texto", en: "\uD83D\uDC41\uFE0F Show the text", de: "\uD83D\uDC41\uFE0F Text anzeigen", ko: "\uD83D\uDC41\uFE0F 글 보기", zh: "\uD83D\uDC41\uFE0F 显示文本" },
    "\uD83D\uDE48 Cacher le texte": { es: "\uD83D\uDE48 Ocultar el texto", en: "\uD83D\uDE48 Hide the text", de: "\uD83D\uDE48 Text ausblenden", ko: "\uD83D\uDE48 글 숨기기", zh: "\uD83D\uDE48 隐藏文本" },
    "Voir les réponses": { es: "Ver las respuestas", en: "Show answers" },
    "Recommencer": { es: "Empezar de nuevo", en: "Start over" },

    /* navigation du site et pages de niveau */
    "🏠 Accueil": { es: "🏠 Inicio", en: "🏠 Home" },
    "← Accueil": { es: "← Inicio", en: "← Home" },
    "← Retour à l'accueil": { es: "← Volver al inicio", en: "← Back to home" },
    "Tous les niveaux": { es: "Todos los niveles", en: "All levels" },
    "← Tous les niveaux": { es: "← Todos los niveles", en: "← All levels" },
    "🧪 Grammaire": { es: "🧪 Gramática", en: "🧪 Grammar" },
    "📖 Lectures": { es: "📖 Lecturas", en: "📖 Readings" },
    "🎧 Audios": { es: "🎧 Audios", en: "🎧 Audio" },
    "🎬 Vidéo": { es: "🎬 Vídeo", en: "🎬 Video" },
    "🧪 Laboratoire de grammaire": { es: "🧪 Laboratorio de gramática", en: "🧪 Grammar lab" },
    "Laboratoire de grammaire": { es: "Laboratorio de gramática", en: "Grammar lab" },
    "Leçons numérotées": { es: "Lecciones numeradas", en: "Numbered lessons" },
    "Fiches complémentaires": { es: "Fichas complementarias", en: "Extra worksheets" },
    "Lectures": { es: "Lecturas", en: "Readings" },
    "Audios": { es: "Audios", en: "Audio" },
    "Aucun résultat.": { es: "Sin resultados.", en: "No results." },
    "Rechercher une leçon...": { es: "Buscar una lección...", en: "Search for a lesson..." },

    /* étiquettes des fiches */
    "PDF": { es: "PDF", en: "PDF" },
    "Interactif": { es: "Interactivo", en: "Interactive" },
    "Image": { es: "Imagen", en: "Image" },
    "Audio": { es: "Audio", en: "Audio" },
    "📄 Ouvrir le PDF": { es: "📄 Abrir el PDF", en: "📄 Open the PDF" },
    "🎮 Ouvrir l\u2019activité": { es: "🎮 Abrir la actividad", en: "🎮 Open the activity" },
    "🖼️ Voir l\u2019image": { es: "🖼️ Ver la imagen", en: "🖼️ View the image" },
    "🎧 Écouter l\u2019audio": { es: "🎧 Escuchar el audio", en: "🎧 Play the audio" },
    "Site local généré pour consulter les fichiers de cours de français": { es: "Sitio del curso para consultar los materiales de francés", en: "Course site for browsing the French class materials" }
  };

  /* Allemand, coréen et chinois pour tout ce que le site sait déjà dire en
     espagnol et en anglais. Les leçons portent leur propre sélecteur ; ceci
     couvre les pages générales : accueil, niveaux, index, quiz, ateliers. */
  var MAS = {
    "🇫🇷 Welcome to your French learning journey": { de: "🇫🇷 Willkommen auf deiner Reise zum Französischen", ko: "🇫🇷 프랑스어 학습 여정에 오신 것을 환영합니다", zh: "🇫🇷 欢迎开启你的法语学习之旅" },
    "Accès réservé": { de: "Geschützter Bereich", ko: "접근 제한", zh: "访问受限" },
    "Entre ton code et ton PIN pour accéder au site.": { de: "Gib deinen Code und deine PIN ein, um die Seite zu öffnen.", ko: "사이트에 들어가려면 코드와 PIN을 입력하세요.", zh: "请输入你的代码和 PIN 以进入网站。" },
    "Entrer": { de: "Eintreten", ko: "입장", zh: "进入" },
    "Code ou PIN incorrect.": { de: "Code oder PIN falsch.", ko: "코드 또는 PIN이 올바르지 않습니다.", zh: "代码或 PIN 不正确。" },
    "Code (ex. A1B2C3)": { de: "Code (z. B. A1B2C3)", ko: "코드 (예: A1B2C3)", zh: "代码（例如 A1B2C3）" },
    "PIN (4 chiffres)": { de: "PIN (4 Ziffern)", ko: "PIN (4자리)", zh: "PIN（4 位数字）" },
    "How this lesson works": { de: "So funktioniert diese Lektion", ko: "이 수업의 진행 방식", zh: "本课的学习方式" },
    "Language": { de: "Sprache", ko: "언어", zh: "语言" },
    "Focus": { de: "Schwerpunkt", ko: "학습 목표", zh: "重点" },
    "Time": { de: "Dauer", ko: "소요 시간", zh: "时长" },
    "Source": { de: "Quelle", ko: "출처", zh: "来源" },
    "Level": { de: "Niveau", ko: "수준", zh: "等级" },
    "Check my answers": { de: "Meine Antworten prüfen", ko: "내 답 확인하기", zh: "检查我的答案" },
    "Check": { de: "Prüfen", ko: "확인", zh: "检查" },
    "Check the verbs": { de: "Die Verben prüfen", ko: "동사 확인하기", zh: "检查动词" },
    "Show answers": { de: "Antworten anzeigen", ko: "정답 보기", zh: "显示答案" },
    "Show model answer": { de: "Musterantwort anzeigen", ko: "모범 답안 보기", zh: "显示范例答案" },
    "Show a model answer": { de: "Eine Musterantwort anzeigen", ko: "모범 답안 하나 보기", zh: "显示一个范例答案" },
    "Show model answers": { de: "Musterantworten anzeigen", ko: "모범 답안 모두 보기", zh: "显示范例答案" },
    "Model answer": { de: "Musterantwort", ko: "모범 답안", zh: "范例答案" },
    "Model answers": { de: "Musterantworten", ko: "모범 답안", zh: "范例答案" },
    "Model:": { de: "Muster:", ko: "모범 답안:", zh: "范例：" },
    "Given": { de: "Vorgegeben", ko: "제시된 예", zh: "已给出" },
    "correct": { de: "richtig", ko: "정답", zh: "正确" },
    "Continue →": { de: "Weiter →", ko: "계속 →", zh: "继续 →" },
    "Restart practice": { de: "Übung neu starten", ko: "연습 다시 시작", zh: "重新开始练习" },
    "🔊 Listen": { de: "🔊 Anhören", ko: "🔊 듣기", zh: "🔊 收听" },
    "🔊 Read it aloud": { de: "🔊 Laut vorlesen", ko: "🔊 소리 내어 읽기", zh: "🔊 朗读" },
    "Vérifier": { de: "Prüfen", ko: "확인", zh: "检查" },
    "Voir les réponses": { de: "Antworten anzeigen", ko: "정답 보기", zh: "显示答案" },
    "Recommencer": { de: "Neu beginnen", ko: "다시 시작", zh: "重新开始" },
    "🏠 Accueil": { de: "🏠 Startseite", ko: "🏠 홈", zh: "🏠 首页" },
    "← Accueil": { de: "← Startseite", ko: "← 홈", zh: "← 首页" },
    "← Retour à l'accueil": { de: "← Zurück zur Startseite", ko: "← 홈으로 돌아가기", zh: "← 返回首页" },
    "Tous les niveaux": { de: "Alle Niveaus", ko: "전체 레벨", zh: "所有等级" },
    "← Tous les niveaux": { de: "← Alle Niveaus", ko: "← 전체 레벨", zh: "← 所有等级" },
    "🧪 Grammaire": { de: "🧪 Grammatik", ko: "🧪 문법", zh: "🧪 语法" },
    "📖 Lectures": { de: "📖 Lesetexte", ko: "📖 읽기", zh: "📖 阅读" },
    "🎧 Audios": { de: "🎧 Hörmaterial", ko: "🎧 듣기", zh: "🎧 音频" },
    "🎬 Vidéo": { de: "🎬 Video", ko: "🎬 영상", zh: "🎬 视频" },
    "🧪 Laboratoire de grammaire": { de: "🧪 Grammatiklabor", ko: "🧪 문법 실험실", zh: "🧪 语法实验室" },
    "Laboratoire de grammaire": { de: "Grammatiklabor", ko: "문법 실험실", zh: "语法实验室" },
    "Leçons numérotées": { de: "Nummerierte Lektionen", ko: "번호순 수업", zh: "编号课程" },
    "Fiches complémentaires": { de: "Ergänzende Arbeitsblätter", ko: "보충 자료", zh: "补充讲义" },
    "Lectures": { de: "Lesetexte", ko: "읽기", zh: "阅读" },
    "Audios": { de: "Hörmaterial", ko: "듣기", zh: "音频" },
    "Aucun résultat.": { de: "Keine Ergebnisse.", ko: "결과가 없습니다.", zh: "没有结果。" },
    "Rechercher une leçon...": { de: "Eine Lektion suchen...", ko: "수업 검색...", zh: "搜索课程..." },
    "PDF": { de: "PDF", ko: "PDF", zh: "PDF" },
    "Interactif": { de: "Interaktiv", ko: "인터랙티브", zh: "互动" },
    "Image": { de: "Bild", ko: "이미지", zh: "图片" },
    "Audio": { de: "Audio", ko: "오디오", zh: "音频" },
    "📄 Ouvrir le PDF": { de: "📄 PDF öffnen", ko: "📄 PDF 열기", zh: "📄 打开 PDF" },
    "🎮 Ouvrir l\\u2019activité": { de: "🎮 Die Aktivität öffnen", ko: "🎮 활동 열기", zh: "🎮 打开活动" },
    "🖼️ Voir l\\u2019image": { de: "🖼️ Das Bild ansehen", ko: "🖼️ 이미지 보기", zh: "🖼️ 查看图片" },
    "🎧 Écouter l\\u2019audio": { de: "🎧 Das Audio anhören", ko: "🎧 오디오 듣기", zh: "🎧 收听音频" },
    "Site local généré pour consulter les fichiers de cours de français": { de: "Kurs-Website für die Unterrichtsmaterialien des Französischkurses", ko: "프랑스어 수업 자료를 모아 둔 학습 사이트", zh: "用于查阅法语课程资料的课程网站" },
    "🇫🇷 Français A1.1": { de: "🇫🇷 Französisch A1.1", ko: "🇫🇷 프랑스어 A1.1", zh: "🇫🇷 法语 A1.1" },
    "Site local généré pour consulter les fichiers du cours A1.1": { de: "Kurs-Website für die Materialien des Kurses A1.1", ko: "A1.1 수업 자료를 모아 둔 학습 사이트", zh: "用于查阅 A1.1 课程资料的网站" },
    "Pour finir le niveau": { de: "Zum Abschluss des Niveaus", ko: "레벨 마무리하기", zh: "完成本等级" },
    "Quiz de révision A1.1": { de: "Wiederholungsquiz A1.1", ko: "A1.1 복습 퀴즈", zh: "A1.1 复习测验" },
    "Les 14 leçons en un seul examen : 42 questions notées (écouter, lire, écrire), l'oral en entraînement, et les audios dans une vraie voix québécoise. Note de passage : 70 %.": { de: "Die 14 Lektionen in einer einzigen Prüfung: 42 bewertete Fragen (Hören, Lesen, Schreiben), das Sprechen als Übung, und die Hörtexte in echter Québecer Stimme. Bestehensgrenze: 70 %.", ko: "14개 수업을 한 번의 시험으로: 채점되는 42문항(듣기·읽기·쓰기), 말하기는 연습용, 음성은 실제 퀘벡 발음입니다. 합격 기준: 70 %.", zh: "14 节课汇成一次考试：42 道计分题（听、读、写），口语为练习不计分，音频采用真实的魁北克口音。及格线：70 %。" },
    "Commencer le quiz": { de: "Das Quiz starten", ko: "퀴즈 시작하기", zh: "开始测验" },
    "On va apprendre !": { de: "Los geht's!", ko: "함께 배워요!", zh: "一起来学吧！" },
    "Grammaire": { de: "Grammatik", ko: "문법", zh: "语法" },
    "Grammaire · Lectures · Audios — tout le matériel de cours en un seul endroit": { de: "Grammatik · Lesetexte · Hörmaterial — das gesamte Kursmaterial an einem Ort", ko: "문법 · 읽기 · 듣기 — 모든 수업 자료를 한곳에", zh: "语法 · 阅读 · 音频 —— 所有课程资料集中在一处" },
    "Toutes les leçons, du vocabulaire aux structures grammaticales — interactives et PDF.": { de: "Alle Lektionen, vom Wortschatz bis zu den grammatischen Strukturen — interaktiv und als PDF.", ko: "어휘부터 문법 구조까지 모든 수업 — 인터랙티브 자료와 PDF.", zh: "从词汇到语法结构的全部课程 —— 互动版与 PDF。" },
    "Textes courts pour travailler la compréhension écrite.": { de: "Kurze Texte zum Üben des Leseverstehens.", ko: "읽기 이해를 연습하는 짧은 지문.", zh: "用于练习阅读理解的短文。" },
    "Écoute et prononciation — pistes audio et activités interactives.": { de: "Hören und Aussprache — Audiodateien und interaktive Übungen.", ko: "듣기와 발음 — 음원과 인터랙티브 활동.", zh: "听力与发音 —— 音频和互动练习。" },
    "← Français A1.1": { de: "← Französisch A1.1", ko: "← 프랑스어 A1.1", zh: "← 法语 A1.1" },
    "Quiz de révision — Niveau A1.1": { de: "Wiederholungsquiz — Niveau A1.1", ko: "복습 퀴즈 — A1.1 레벨", zh: "复习测验 —— A1.1 等级" },
    "A cumulative exam-style review covering everything from your A1.1 lessons — the alphabet through professions — organized by the four language skills: listening, reading, speaking and writing.": { de: "Eine zusammenfassende Prüfung über den gesamten Stoff von A1.1 — vom Alphabet bis zu den Berufen — geordnet nach den vier Fertigkeiten: Hören, Lesen, Sprechen und Schreiben.", ko: "알파벳부터 직업까지 A1.1 전 과정을 아우르는 시험 형식의 종합 복습으로, 듣기·읽기·말하기·쓰기 네 영역으로 구성되어 있습니다.", zh: "一次涵盖 A1.1 全部内容的考试式综合复习 —— 从字母到职业 —— 按听、读、说、写四项技能编排。" },
    "Format examen": { de: "Prüfungsformat", ko: "시험 형식", zh: "考试形式" },
    "— every question is multiple-choice, so results are exact. Answer everything, then press": { de: "— jede Frage ist eine Multiple-Choice-Frage, die Auswertung ist also exakt. Beantworte alles und drücke dann", ko: "— 모든 문항이 객관식이므로 결과가 정확합니다. 전부 답한 뒤 다음을 누르세요", zh: "—— 每道题都是选择题，所以结果是精确的。全部作答后，请按" },
    "to see your score all at once.": { de: ", um dein Ergebnis auf einmal zu sehen.", ko: ". 그러면 점수가 한 번에 표시됩니다.", zh: "，即可一次看到全部成绩。" },
    "🔒 Once you pick an answer, it locks in — you can't change it afterwards.": { de: "🔒 Sobald du eine Antwort wählst, wird sie festgelegt — danach kannst du sie nicht mehr ändern.", ko: "🔒 답을 한 번 고르면 확정되어 나중에 바꿀 수 없습니다.", zh: "🔒 一旦选定答案就会锁定，之后无法更改。" },
    "🎧 Each listening item can be played a": { de: "🎧 Jeder Hörabschnitt kann", ko: "🎧 각 듣기 문항은", zh: "🎧 每道听力题最多可以播放" },
    "maximum of two times": { de: "höchstens zweimal", ko: "최대 두 번까지", zh: "两次" },
    ", in a real Quebec voice.": { de: "abgespielt werden, in echter Québecer Stimme.", ko: "재생할 수 있으며, 실제 퀘벡 발음입니다.", zh: "，采用真实的魁北克口音。" },
    "✅ You need": { de: "✅ Du brauchst", ko: "✅ 합격하려면", zh: "✅ 你需要达到" },
    "on the graded questions (listening + reading + writing, 42 total) to pass. Below that, retake the whole exam — it reshuffles each time.": { de: "bei den bewerteten Fragen (Hören + Lesen + Schreiben, 42 insgesamt), um zu bestehen. Darunter wiederholst du die ganze Prüfung — sie wird jedes Mal neu gemischt.", ko: "채점 문항(듣기 + 읽기 + 쓰기, 총 42문항)에서 이 점수가 필요합니다. 그보다 낮으면 시험 전체를 다시 봐야 하며, 문제는 매번 새로 섞입니다.", zh: "才能通过计分部分（听力 + 阅读 + 写作，共 42 题）。低于此分数就要重考整份试卷 —— 每次题目都会重新打乱。" },
    "🗣️ Speaking is practice only (type or dictate what you'd say) — not graded, but included in the email summary for your teacher.": { de: "🗣️ Das Sprechen ist reine Übung (tippe oder diktiere, was du sagen würdest) — es wird nicht bewertet, erscheint aber in der E-Mail-Zusammenfassung für deine Lehrerin.", ko: "🗣️ 말하기는 연습일 뿐입니다(하고 싶은 말을 입력하거나 받아쓰기로 남기세요). 채점되지는 않지만 선생님께 보내는 이메일 요약에는 포함됩니다.", zh: "🗣️ 口语只是练习（打字或用语音听写写下你要说的话）—— 不计分，但会出现在发给老师的邮件总结里。" },
    "✉️ After finishing, a button prepares an email with your full results for you to send to your teacher.": { de: "✉️ Nach dem Abschluss bereitet eine Schaltfläche eine E-Mail mit deinen vollständigen Ergebnissen vor, die du an deine Lehrerin schicken kannst.", ko: "✉️ 시험을 마치면 버튼 하나로 전체 결과가 담긴 이메일이 준비되고, 선생님께 보내기만 하면 됩니다.", zh: "✉️ 完成后，点击按钮即可生成一封含有全部成绩的邮件，直接发给老师即可。" },
    "Ton prénom :": { de: "Dein Vorname:", ko: "이름:", zh: "你的名字：" },
    "Écris ton prénom ici": { de: "Schreib hier deinen Vornamen", ko: "여기에 이름을 쓰세요", zh: "在此写下你的名字" },
    "Topics": { de: "Themen", ko: "주제", zh: "主题" },
    "14 lessons reviewed": { de: "14 wiederholte Lektionen", ko: "복습하는 수업 14개", zh: "复习 14 节课" },
    "Pass mark": { de: "Bestehensgrenze", ko: "합격 기준", zh: "及格线" },
    "1 · Compréhension orale": { de: "1 · Hörverstehen", ko: "1 · 듣기 이해", zh: "1 · 听力理解" },
    "2 · Compréhension écrite": { de: "2 · Leseverstehen", ko: "2 · 읽기 이해", zh: "2 · 阅读理解" },
    "3 · Expression orale": { de: "3 · Mündlicher Ausdruck", ko: "3 · 말하기", zh: "3 · 口语表达" },
    "4 · Expression écrite": { de: "4 · Schriftlicher Ausdruck", ko: "4 · 쓰기", zh: "4 · 书面表达" },
    "Compréhension orale": { de: "Hörverstehen", ko: "듣기 이해", zh: "听力理解" },
    "Compréhension écrite": { de: "Leseverstehen", ko: "읽기 이해", zh: "阅读理解" },
    "Expression orale": { de: "Mündlicher Ausdruck", ko: "말하기", zh: "口语表达" },
    "Expression écrite": { de: "Schriftlicher Ausdruck", ko: "쓰기", zh: "书面表达" },
    "entraînement — non noté": { de: "Übung — nicht bewertet", ko: "연습 — 채점 안 함", zh: "练习 —— 不计分" },
    "🎧 Listen and choose": { de: "🎧 Hören und auswählen", ko: "🎧 듣고 고르기", zh: "🎧 听并选择" },
    "Press play to hear each item in French (max. 2 plays), then pick the correct answer. One question per lesson topic.": { de: "Drücke auf Abspielen, um jeden Abschnitt auf Französisch zu hören (max. 2 Mal), und wähle dann die richtige Antwort. Eine Frage pro Lektionsthema.", ko: "재생을 눌러 각 문항을 프랑스어로 들은 뒤(최대 2회) 정답을 고르세요. 수업 주제마다 한 문항씩 나옵니다.", zh: "点击播放，用法语听每道题（最多两次），然后选出正确答案。每个课程主题一题。" },
    "📖 Read and understand": { de: "📖 Lesen und verstehen", ko: "📖 읽고 이해하기", zh: "📖 阅读并理解" },
    "A short sentence or mini-text for each topic, followed by a comprehension question.": { de: "Ein kurzer Satz oder Minitext zu jedem Thema, gefolgt von einer Verständnisfrage.", ko: "주제마다 짧은 문장이나 미니 지문이 나오고, 이어서 이해 확인 문항이 있습니다.", zh: "每个主题配一个短句或小短文，后面跟一道理解题。" },
    "🗣️ Speak it out loud": { de: "🗣️ Sprich es laut aus", ko: "🗣️ 소리 내어 말하기", zh: "🗣️ 大声说出来" },
    "Say your answer out loud and use the dictée button so the page writes down what you said — or just type it, if dictée isn't available on your browser (it needs Chrome, Edge or Safari). Not auto-graded — it's included in your email summary so your teacher can check it herself.": { de: "Sprich deine Antwort laut aus und nutze die Diktier-Schaltfläche, damit die Seite aufschreibt, was du gesagt hast — oder tippe sie einfach, falls das Diktieren in deinem Browser nicht geht (es braucht Chrome, Edge oder Safari). Wird nicht automatisch bewertet — es kommt in deine E-Mail-Zusammenfassung, damit deine Lehrerin es selbst ansehen kann.", ko: "답을 소리 내어 말하고 받아쓰기 버튼을 누르면 말한 내용이 페이지에 적힙니다. 브라우저에서 받아쓰기가 안 되면(Chrome, Edge, Safari 필요) 직접 입력해도 됩니다. 자동 채점은 되지 않지만 이메일 요약에 포함되어 선생님이 직접 확인하실 수 있습니다.", zh: "把答案大声说出来，并使用听写按钮让页面记录你说的内容 —— 如果你的浏览器不支持听写（需要 Chrome、Edge 或 Safari），直接打字也可以。不会自动评分 —— 但会收进邮件总结里，方便老师亲自查看。" },
    "✍️ Write it correctly": { de: "✍️ Schreib es richtig", ko: "✍️ 바르게 쓰기", zh: "✍️ 正确地写出来" },
    "Pick the word or form that correctly completes each sentence.": { de: "Wähle das Wort oder die Form, die jeden Satz richtig ergänzt.", ko: "각 문장을 올바르게 완성하는 단어나 형태를 고르세요.", zh: "选出能正确补全每个句子的词或形式。" },
    "▶ Écouter": { de: "▶ Anhören", ko: "▶ 듣기", zh: "▶ 收听" },
    "▶ Listen to model": { de: "▶ Mustersatz anhören", ko: "▶ 모범 답안 듣기", zh: "▶ 收听范例" },
    "Listen to model": { de: "Mustersatz anhören", ko: "모범 답안 듣기", zh: "收听范例" },
    "🎤 Dictée": { de: "🎤 Diktat", ko: "🎤 받아쓰기", zh: "🎤 语音听写" },
    "🎤 Dictée indisponible": { de: "🎤 Diktat nicht verfügbar", ko: "🎤 받아쓰기 사용 불가", zh: "🎤 语音听写不可用" },
    "■ Arrêter": { de: "■ Stoppen", ko: "■ 중지", zh: "■ 停止" },
    "Ce que tu as dit apparaît ici — ou écris-le toi-même.": { de: "Was du gesagt hast, erscheint hier — oder schreib es selbst.", ko: "말한 내용이 여기에 나타납니다 — 직접 입력해도 됩니다.", zh: "你说的话会显示在这里 —— 也可以自己写。" },
    "La dictée vocale marche dans Chrome, Edge et Safari. Écris ta réponse toi-même ci-dessus.": { de: "Das Sprachdiktat funktioniert in Chrome, Edge und Safari. Schreib deine Antwort oben selbst.", ko: "음성 받아쓰기는 Chrome, Edge, Safari에서 작동합니다. 위에 직접 답을 쓰세요.", zh: "语音听写可在 Chrome、Edge 和 Safari 中使用。请在上方自行写出答案。" },
    "Parle maintenant…": { de: "Sprich jetzt…", ko: "지금 말하세요…", zh: "现在请说…" },
    "Le micro est bloqué dans ton navigateur. Autorise-le, ou écris ta réponse toi-même.": { de: "Das Mikrofon ist in deinem Browser blockiert. Erlaube es, oder schreib deine Antwort selbst.", ko: "브라우저에서 마이크가 차단되어 있습니다. 허용하거나 답을 직접 입력하세요.", zh: "麦克风在你的浏览器中被阻止了。请允许使用，或自己写出答案。" },
    "Je n'ai rien entendu. Réessaie en parlant plus près du micro.": { de: "Ich habe nichts gehört. Versuch es noch einmal, näher am Mikrofon.", ko: "아무 소리도 들리지 않았습니다. 마이크에 더 가까이 대고 다시 말해 보세요.", zh: "没有听到任何声音。请靠近麦克风再试一次。" },
    "La dictée a besoin d'internet. Vérifie ta connexion, ou écris ta réponse.": { de: "Das Diktat braucht Internet. Prüfe deine Verbindung, oder schreib deine Antwort.", ko: "받아쓰기에는 인터넷이 필요합니다. 연결을 확인하거나 답을 직접 쓰세요.", zh: "语音听写需要联网。请检查网络连接，或自己写出答案。" },
    "La dictée n'a pas pu démarrer. Écris ta réponse toi-même.": { de: "Das Diktat konnte nicht starten. Schreib deine Antwort selbst.", ko: "받아쓰기를 시작할 수 없습니다. 답을 직접 입력하세요.", zh: "语音听写无法启动。请自己写出答案。" },
    "La dictée n'a pas pu démarrer sur cet appareil. Écris ta réponse toi-même.": { de: "Das Diktat konnte auf diesem Gerät nicht starten. Schreib deine Antwort selbst.", ko: "이 기기에서는 받아쓰기를 시작할 수 없습니다. 답을 직접 입력하세요.", zh: "语音听写无法在此设备上启动。请自己写出答案。" },
    "Prêt(e) à terminer ?": { de: "Bereit zum Abschließen?", ko: "마칠 준비가 되었나요?", zh: "准备好结束了吗？" },
    "Once every graded question (listening, reading and writing — 42 total) is answered and you've written your name above, finish the exam to see your score.": { de: "Sobald alle bewerteten Fragen (Hören, Lesen und Schreiben — 42 insgesamt) beantwortet sind und du oben deinen Namen geschrieben hast, schließe die Prüfung ab, um dein Ergebnis zu sehen.", ko: "채점 문항(듣기·읽기·쓰기 총 42문항)을 모두 풀고 위에 이름을 적었다면 시험을 마치고 점수를 확인하세요.", zh: "当所有计分题（听力、阅读和写作，共 42 题）都已作答，并且你已在上方写下名字，就可以结束考试查看成绩。" },
    "Terminer l'examen": { de: "Die Prüfung abschließen", ko: "시험 마치기", zh: "结束考试" },
    "Écris ton prénom en haut de la page": { de: "Schreib deinen Vornamen oben auf der Seite", ko: "페이지 위쪽에 이름을 쓰세요", zh: "请在页面顶部写下你的名字" },
    "Examen terminé": { de: "Prüfung abgeschlossen", ko: "시험 종료", zh: "考试结束" },
    "Recommencer l'examen": { de: "Die Prüfung wiederholen", ko: "시험 다시 보기", zh: "重新考试" },
    "✅ Examen réussi !": { de: "✅ Prüfung bestanden!", ko: "✅ 합격했습니다!", zh: "✅ 考试通过！" },
    "❌ Examen non réussi": { de: "❌ Prüfung nicht bestanden", ko: "❌ 불합격", zh: "❌ 考试未通过" },
    "Bravo, tu as dépassé la note de passage.": { de: "Bravo, du liegst über der Bestehensgrenze.", ko: "잘했어요, 합격 기준을 넘었습니다.", zh: "太棒了，你超过了及格线。" },
    "Il faut au moins 70% pour réussir.": { de: "Zum Bestehen braucht man mindestens 70 %.", ko: "합격하려면 최소 70 %가 필요합니다.", zh: "至少要 70 % 才能通过。" },
    "Note de passage :": { de: "Bestehensgrenze:", ko: "합격 기준:", zh: "及格线：" },
    "✉️ Envoyer mes résultats à ma prof": { de: "✉️ Meine Ergebnisse an meine Lehrerin senden", ko: "✉️ 선생님께 결과 보내기", zh: "✉️ 把我的成绩发给老师" },
    "Le bouton ouvre ton application de courrier avec tout déjà rempli (destinataire, score détaillé, et ce que tu as dit à l'oral) — il ne reste qu'à appuyer sur « Envoyer ».": { de: "Die Schaltfläche öffnet dein E-Mail-Programm mit allem schon ausgefüllt (Empfängerin, ausführliches Ergebnis und das, was du mündlich gesagt hast) — du musst nur noch auf „Senden“ drücken.", ko: "버튼을 누르면 받는 사람, 상세 점수, 말하기로 답한 내용까지 모두 채워진 상태로 메일 앱이 열립니다. 「보내기」만 누르면 됩니다.", zh: "点击按钮会打开你的邮件应用，内容已全部填好（收件人、详细成绩，以及你口语部分说的内容）—— 只需按下「发送」。" },
    "Quiz de révision A1.1 — couvre : alphabet, prononciation, liaison, se présenter, nombres 1–20, nombres 20–10 000, les mois, avoir & être, les nationalités, la famille, les adjectifs possessifs, la négation, masculin ou féminin, les professions.": { de: "Wiederholungsquiz A1.1 — umfasst: Alphabet, Aussprache, Liaison, sich vorstellen, Zahlen 1–20, Zahlen 20–10 000, die Monate, avoir & être, die Nationalitäten, die Familie, die Possessivbegleiter, die Verneinung, männlich oder weiblich, die Berufe.", ko: "A1.1 복습 퀴즈 — 알파벳, 발음, 연음, 자기소개, 1~20 숫자, 20~10 000 숫자, 월 이름, avoir와 être, 국적, 가족, 소유 형용사, 부정문, 남성·여성 구분, 직업을 다룹니다.", zh: "A1.1 复习测验 —— 涵盖：字母、发音、连音、自我介绍、1–20 的数字、20–10 000 的数字、月份、avoir 与 être、国籍、家庭、主有形容词、否定句、阳性还是阴性、职业。" },
    "Which letter did you hear?": { de: "Welchen Buchstaben hast du gehört?", ko: "어떤 글자를 들었나요?", zh: "你听到的是哪个字母？" },
    "Which word was just spelled out, letter by letter?": { de: "Welches Wort wurde gerade Buchstabe für Buchstabe buchstabiert?", ko: "방금 한 글자씩 불러 준 단어는 무엇인가요?", zh: "刚才逐字母拼出的是哪个词？" },
    "Which vowel sound is repeated in this word?": { de: "Welcher Vokallaut wiederholt sich in diesem Wort?", ko: "이 단어에서 반복되는 모음 소리는 무엇인가요?", zh: "这个词里重复出现的是哪个元音？" },
    "Which nasal vowel do you hear?": { de: "Welchen Nasalvokal hörst du?", ko: "어떤 비모음이 들리나요?", zh: "你听到的是哪个鼻化元音？" },
    "What sound links « les » and « amis »?": { de: "Welcher Laut verbindet « les » und « amis »?", ko: "« les »와 « amis »를 이어 주는 소리는 무엇인가요?", zh: "是哪个音把 « les » 和 « amis » 连在一起？" },
    "What sound links « grand » and « ami »?": { de: "Welcher Laut verbindet « grand » und « ami »?", ko: "« grand »와 « ami »를 이어 주는 소리는 무엇인가요?", zh: "是哪个音把 « grand » 和 « ami » 连在一起？" },
    "Which is the right kind of answer to this question?": { de: "Welche Art von Antwort passt zu dieser Frage?", ko: "이 질문에 알맞은 답의 종류는 무엇인가요?", zh: "这个问题应该用哪一类回答？" },
    "Which number did you hear?": { de: "Welche Zahl hast du gehört?", ko: "어떤 숫자를 들었나요?", zh: "你听到的是哪个数字？" },
    "Which season is being described?": { de: "Welche Jahreszeit wird beschrieben?", ko: "어떤 계절을 설명하고 있나요?", zh: "描述的是哪个季节？" },
    "Which verb is used — avoir or être?": { de: "Welches Verb wird verwendet — avoir oder être?", ko: "어떤 동사를 쓰나요 — avoir인가요, être인가요?", zh: "用的是哪个动词 —— avoir 还是 être？" },
    "Which country is this person from?": { de: "Aus welchem Land kommt diese Person?", ko: "이 사람은 어느 나라 사람인가요?", zh: "这个人来自哪个国家？" },
    "Who is being described?": { de: "Wer wird beschrieben?", ko: "누구를 묘사하고 있나요?", zh: "描述的是谁？" },
    "What is her profession?": { de: "Was ist ihr Beruf?", ko: "그 사람의 직업은 무엇인가요?", zh: "她的职业是什么？" },
    "Which word is being spelled out?": { de: "Welches Wort wird buchstabiert?", ko: "철자를 부르고 있는 단어는 무엇인가요?", zh: "正在拼读的是哪个词？" },
    "Which city has the [u] sound (like English \\\"oo\\\")?": { de: "Welche Stadt hat den Laut [u] (wie das englische „oo“)?", ko: "[u] 소리(영어의 \"oo\"처럼)가 들어 있는 도시는 어디인가요?", zh: "哪座城市含有 [u] 这个音（类似英语的 \"oo\"）？" },
    "Why do « les » and « amis » link together?": { de: "Warum verbinden sich « les » und « amis »?", ko: "« les »와 « amis »는 왜 연음이 되나요?", zh: "为什么 « les » 和 « amis » 会连读？" },
    "Is this a formal or informal conversation?": { de: "Ist dieses Gespräch förmlich oder vertraut?", ko: "이 대화는 격식체인가요, 반말인가요?", zh: "这段对话是正式的还是随意的？" },
    "How old is Léo's sister?": { de: "Wie alt ist Léos Schwester?", ko: "Léo의 여동생은 몇 살인가요?", zh: "Léo 的姐妹几岁？" },
    "Which month is the hottest?": { de: "Welcher Monat ist der heißeste?", ko: "가장 더운 달은 언제인가요?", zh: "哪个月份最热？" },
    "How much does the milk cost?": { de: "Was kostet die Milch?", ko: "우유는 얼마인가요?", zh: "牛奶多少钱？" },
    "Which verb is used to express being sleepy (« sommeil »)?": { de: "Welches Verb drückt Müdigkeit aus (« sommeil »)?", ko: "졸림(« sommeil »)을 나타낼 때 어떤 동사를 쓰나요?", zh: "表示困倦（« sommeil »）要用哪个动词？" },
    "What is Roberto's nationality?": { de: "Welche Nationalität hat Roberto?", ko: "Roberto의 국적은 무엇인가요?", zh: "Roberto 是哪国人？" },
    "What does Clémence look like?": { de: "Wie sieht Clémence aus?", ko: "Clémence는 어떻게 생겼나요?", zh: "Clémence 长什么样？" },
    "How do you correctly say « her eyes »?": { de: "Wie sagt man richtig « ihre Augen »?", ko: "« 그녀의 눈 »은 어떻게 말해야 올바른가요?", zh: "« 她的眼睛 » 要怎么说才正确？" },
    "Does this person speak French?": { de: "Spricht diese Person Französisch?", ko: "이 사람은 프랑스어를 하나요?", zh: "这个人会说法语吗？" },
    "Which article correctly goes with « actrice »?": { de: "Welcher Artikel passt zu « actrice »?", ko: "« actrice »에 맞는 관사는 무엇인가요?", zh: "« actrice » 要搭配哪个冠词？" },
    "What does a boulanger do?": { de: "Was macht ein boulanger?", ko: "boulanger는 무슨 일을 하나요?", zh: "boulanger 是做什么的？" },
    "Choisis la bonne orthographe.": { de: "Wähle die richtige Schreibweise.", ko: "올바른 철자를 고르세요.", zh: "选出正确的拼写。" },
    "Complète la règle.": { de: "Ergänze die Regel.", ko: "규칙을 완성하세요.", zh: "补全规则。" },
    "Quel son fait la liaison entre les deux mots ?": { de: "Welchen Laut ergibt die Liaison zwischen den beiden Wörtern?", ko: "두 단어 사이의 연음은 어떤 소리가 나나요?", zh: "这两个词之间的连音发什么音？" },
    "Complète la phrase.": { de: "Ergänze den Satz.", ko: "문장을 완성하세요.", zh: "补全句子。" },
    "Choisis la bonne orthographe de ce nombre en lettres.": { de: "Wähle die richtige Schreibweise dieser Zahl in Buchstaben.", ko: "이 숫자를 글자로 쓴 올바른 철자를 고르세요.", zh: "选出这个数字写成文字时的正确拼法。" },
    "Quelle préposition est correcte ?": { de: "Welche Präposition ist richtig?", ko: "어떤 전치사가 맞나요?", zh: "哪个介词是正确的？" },
    "Quel possessif est correct ?": { de: "Welcher Possessivbegleiter ist richtig?", ko: "어떤 소유 형용사가 맞나요?", zh: "哪个主有形容词是正确的？" },
    "Choisis la forme négative correcte.": { de: "Wähle die richtige verneinte Form.", ko: "올바른 부정형을 고르세요.", zh: "选出正确的否定形式。" },
    "Quel article est correct ?": { de: "Welcher Artikel ist richtig?", ko: "어떤 관사가 맞나요?", zh: "哪个冠词是正确的？" },
    "Complète avec le mot correct.": { de: "Ergänze mit dem richtigen Wort.", ko: "알맞은 단어로 채우세요.", zh: "用正确的词补全。" },
    "Épelle ton prénom à voix haute, en français.": { de: "Buchstabiere deinen Vornamen laut, auf Französisch.", ko: "프랑스어로 이름의 철자를 소리 내어 말해 보세요.", zh: "用法语大声拼出你的名字。" },
    "Salue quelqu'un et demande comment il/elle va (forme « vous »).": { de: "Begrüße jemanden und frage, wie es ihm oder ihr geht (Form « vous »).", ko: "누군가에게 인사하고 안부를 물어보세요(« vous » 형식).", zh: "向某人打招呼并询问对方好不好（用 « vous » 的形式）。" },
    "Compte à voix haute de 1 à 20.": { de: "Zähle laut von 1 bis 20.", ko: "1부터 20까지 소리 내어 세어 보세요.", zh: "大声从 1 数到 20。" },
    "Dis à voix haute : soixante-dix, quatre-vingts, quatre-vingt-dix, cent.": { de: "Sag laut: soixante-dix, quatre-vingts, quatre-vingt-dix, cent.", ko: "소리 내어 말해 보세요: soixante-dix, quatre-vingts, quatre-vingt-dix, cent.", zh: "大声说出：soixante-dix、quatre-vingts、quatre-vingt-dix、cent。" },
    "Décris-toi à voix haute avec « être » et « avoir » (ton âge, ta personnalité).": { de: "Beschreibe dich laut mit « être » und « avoir » (dein Alter, dein Charakter).", ko: "« être »와 « avoir »를 써서 자신을 소리 내어 소개해 보세요(나이, 성격).", zh: "用 « être » 和 « avoir » 大声介绍自己（年龄、性格）。" },
    "Dis d'où tu viens et quelle est ta nationalité.": { de: "Sag, woher du kommst und welche Nationalität du hast.", ko: "어디에서 왔는지, 국적이 무엇인지 말해 보세요.", zh: "说说你来自哪里，国籍是什么。" },
    "Décris un membre de ta famille à voix haute (son nom, son âge, son caractère).": { de: "Beschreibe laut ein Familienmitglied (Name, Alter, Charakter).", ko: "가족 한 사람을 소리 내어 묘사해 보세요(이름, 나이, 성격).", zh: "大声描述一位家人（名字、年龄、性格）。" },
    "Dis quelle est ta profession, ou celle que tu aimerais avoir.": { de: "Sag, welchen Beruf du hast oder welchen du gern hättest.", ko: "자신의 직업, 또는 갖고 싶은 직업을 말해 보세요.", zh: "说说你的职业，或你想从事的职业。" },
    "Réponds à voix haute : Est-ce que tu aimes les épinards ?": { de: "Antworte laut: Magst du Spinat?", ko: "소리 내어 답해 보세요: 시금치를 좋아하나요?", zh: "大声回答：你喜欢菠菜吗？" },
    "Dis le mois de ton anniversaire, et la saison correspondante.": { de: "Sag den Monat deines Geburtstags und die passende Jahreszeit.", ko: "생일이 있는 달과 그에 해당하는 계절을 말해 보세요.", zh: "说出你生日所在的月份，以及对应的季节。" },
    "🇫🇷 Français A1.2": { de: "🇫🇷 Französisch A1.2", ko: "🇫🇷 프랑스어 A1.2", zh: "🇫🇷 法语 A1.2" },
    "Site local généré pour consulter les fichiers du cours A1.2": { de: "Kurs-Website für die Materialien des Kurses A1.2", ko: "A1.2 수업 자료를 모아 둔 학습 사이트", zh: "用于查阅 A1.2 课程资料的网站" },
    "Vidéo": { de: "Video", ko: "영상", zh: "视频" },
    "🇫🇷 Français A1.3": { de: "🇫🇷 Französisch A1.3", ko: "🇫🇷 프랑스어 A1.3", zh: "🇫🇷 法语 A1.3" },
    "Site local généré pour consulter les fichiers du cours A1.3": { de: "Kurs-Website für die Materialien des Kurses A1.3", ko: "A1.3 수업 자료를 모아 둔 학습 사이트", zh: "用于查阅 A1.3 课程资料的网站" },
    "Cliquez ici": { de: "Hier klicken", ko: "여기를 클릭", zh: "点击这里" },
    "🇫🇷 Français A1": { de: "🇫🇷 Französisch A1", ko: "🇫🇷 프랑스어 A1", zh: "🇫🇷 法语 A1" },
    "Les bases du français : alphabet, grammaire de base, vocabulaire du quotidien.": { de: "Die Grundlagen des Französischen: Alphabet, Basisgrammatik, Alltagswortschatz.", ko: "프랑스어의 기초: 알파벳, 기본 문법, 일상 어휘.", zh: "法语基础：字母、基础语法、日常词汇。" },
    "← Niveaux": { de: "← Niveaus", ko: "← 레벨", zh: "← 等级" },
    "A1 — Débutant": { de: "A1 — Anfänger", ko: "A1 — 입문", zh: "A1 —— 初学者" },
    "Trois étapes, du tout début jusqu'au passé composé.": { de: "Drei Etappen, vom allerersten Anfang bis zum Passé composé.", ko: "맨 처음부터 복합 과거까지, 세 단계.", zh: "三个阶段，从零起步直到复合过去时。" },
    "Grammaire, lectures et audios du premier niveau — les bases du français.": { de: "Grammatik, Lesetexte und Hörmaterial der ersten Stufe — die Grundlagen des Französischen.", ko: "첫 단계의 문법, 읽기, 듣기 — 프랑스어의 기초.", zh: "第一阶段的语法、阅读与音频 —— 法语的基础。" },
    "Grammaire, lectures, audios et vidéo pour continuer à progresser.": { de: "Grammatik, Lesetexte, Hörmaterial und Video, um weiter voranzukommen.", ko: "계속 나아가기 위한 문법, 읽기, 듣기, 영상.", zh: "语法、阅读、音频和视频，助你继续进步。" },
    "Grammaire avancée — passé composé, futur proche et plus encore.": { de: "Fortgeschrittene Grammatik — Passé composé, Futur proche und mehr.", ko: "심화 문법 — 복합 과거, 근접 미래 등.", zh: "进阶语法 —— 复合过去时、最近将来时等等。" },
    "🇫🇷 Français A2": { de: "🇫🇷 Französisch A2", ko: "🇫🇷 프랑스어 A2", zh: "🇫🇷 法语 A2" },
    "Site local généré pour consulter les fichiers du cours A2": { de: "Kurs-Website für die Materialien des Kurses A2", ko: "A2 수업 자료를 모아 둔 학습 사이트", zh: "用于查阅 A2 课程资料的网站" },
    "🇫🇷 Français B1": { de: "🇫🇷 Französisch B1", ko: "🇫🇷 프랑스어 B1", zh: "🇫🇷 法语 B1" },
    "Site local généré pour consulter les fichiers du cours B1": { de: "Kurs-Website für die Materialien des Kurses B1", ko: "B1 수업 자료를 모아 둔 학습 사이트", zh: "用于查阅 B1 课程资料的网站" },
    "Venir de / être en train de": { de: "Venir de / être en train de", ko: "Venir de / être en train de", zh: "Venir de / être en train de" },
    "Le conditionnel présent": { de: "Der Conditionnel présent", ko: "조건법 현재", zh: "条件式现在时" },
    "Le plus-que-parfait": { de: "Das Plus-que-parfait", ko: "대과거", zh: "愈过去时" },
    "L'hypothèse sur le présent et passé": { de: "Die Hypothese in Gegenwart und Vergangenheit", ko: "현재와 과거의 가정", zh: "现在与过去的假设" },
    "Les relatifs composés": { de: "Die zusammengesetzten Relativpronomen", ko: "복합 관계대명사", zh: "复合关系代词" },
    "Le comparatif et le superlatif": { de: "Komparativ und Superlativ", ko: "비교급과 최상급", zh: "比较级与最高级" },
    "Le gérondif": { de: "Das Gérondif", ko: "제롱디프", zh: "副动词" },
    "La négation": { de: "Die Verneinung", ko: "부정문", zh: "否定句" },
    "Le subjonctif": { de: "Der Subjonctif", ko: "접속법", zh: "虚拟式" },
    "La forme passive": { de: "Das Passiv", ko: "수동태", zh: "被动语态" },
    "Venir de / être en train de / être sur le point de, conditionnel, plus-que-parfait, hypothèse, relatifs composés, comparatif et superlatif, gérondif, négation, subjonctif, forme passive.": { de: "Venir de / être en train de / être sur le point de, Conditionnel, Plus-que-parfait, Hypothese, zusammengesetzte Relativpronomen, Komparativ und Superlativ, Gérondif, Verneinung, Subjonctif, Passiv.", ko: "Venir de / être en train de / être sur le point de, 조건법, 대과거, 가정, 복합 관계대명사, 비교급과 최상급, 제롱디프, 부정문, 접속법, 수동태.", zh: "Venir de / être en train de / être sur le point de、条件式、愈过去时、假设、复合关系代词、比较级与最高级、副动词、否定句、虚拟式、被动语态。" },
    "5 thèmes": { de: "5 Themen", ko: "5개 주제", zh: "5 个主题" },
    "Le discours indirect": { de: "Die indirekte Rede", ko: "간접 화법", zh: "间接引语" },
    "Les prépositions à, de, en, par, pour": { de: "Die Präpositionen à, de, en, par, pour", ko: "전치사 à, de, en, par, pour", zh: "介词 à、de、en、par、pour" },
    "L'accord du participe passé": { de: "Die Angleichung des Partizips", ko: "과거분사의 일치", zh: "过去分词的配合" },
    "Les niveaux de formalité": { de: "Die Stilebenen", ko: "격식 수준", zh: "语体层次" },
    "🇫🇷 Français B2.1": { de: "🇫🇷 Französisch B2.1", ko: "🇫🇷 프랑스어 B2.1", zh: "🇫🇷 法语 B2.1" },
    "Discours indirect, prépositions, accord du participe passé, niveaux de formalité.": { de: "Indirekte Rede, Präpositionen, Angleichung des Partizips, Stilebenen.", ko: "간접 화법, 전치사, 과거분사의 일치, 격식 수준.", zh: "间接引语、介词、过去分词的配合、语体层次。" },
    "La cause": { de: "Der Grund", ko: "원인", zh: "原因" },
    "La conséquence": { de: "Die Folge", ko: "결과", zh: "结果" },
    "Le but": { de: "Der Zweck", ko: "목적", zh: "目的" },
    "L'opposition et la concession": { de: "Gegensatz und Einräumung", ko: "대립과 양보", zh: "对立与让步" },
    "L'hypothèse": { de: "Die Hypothese", ko: "가정", zh: "假设" },
    "La comparaison": { de: "Der Vergleich", ko: "비교", zh: "比较" },
    "🇫🇷 Français B2.2": { de: "🇫🇷 Französisch B2.2", ko: "🇫🇷 프랑스어 B2.2", zh: "🇫🇷 法语 B2.2" },
    "La cause, la conséquence, le but, l'opposition et la concession, l'hypothèse, la comparaison.": { de: "Grund, Folge, Zweck, Gegensatz und Einräumung, Hypothese, Vergleich.", ko: "원인, 결과, 목적, 대립과 양보, 가정, 비교.", zh: "原因、结果、目的、对立与让步、假设、比较。" },
    "6 thèmes": { de: "6 Themen", ko: "6개 주제", zh: "6 个主题" },
    "🇫🇷 Français B2": { de: "🇫🇷 Französisch B2", ko: "🇫🇷 프랑스어 B2", zh: "🇫🇷 法语 B2" },
    "Grammaire avancée : discours rapporté, registres, et toute la logique du discours.": { de: "Fortgeschrittene Grammatik: indirekte Rede, Stilebenen und die ganze Logik des Diskurses.", ko: "심화 문법: 간접 화법, 어투, 담화의 논리 전체.", zh: "进阶语法：间接引语、语体，以及完整的语篇逻辑。" },
    "B2 — Intermédiaire avancé": { de: "B2 — Fortgeschritten", ko: "B2 — 중상급", zh: "B2 —— 中高级" },
    "Deux étapes, de la grammaire du discours rapporté aux relations logiques.": { de: "Zwei Etappen, von der Grammatik der indirekten Rede bis zu den logischen Beziehungen.", ko: "간접 화법의 문법에서 논리 관계까지, 두 단계.", zh: "两个阶段，从间接引语的语法到各种逻辑关系。" },
    "Cause, conséquence, but, opposition et concession, hypothèse, comparaison.": { de: "Grund, Folge, Zweck, Gegensatz und Einräumung, Hypothese, Vergleich.", ko: "원인, 결과, 목적, 대립과 양보, 가정, 비교.", zh: "原因、结果、目的、对立与让步、假设、比较。" },
    "📚 Vocabulaire": { de: "📚 Wortschatz", ko: "📚 어휘", zh: "📚 词汇" },
    "Chapitres thématiques numérotés": { de: "Nummerierte Themenkapitel", ko: "주제별 번호순 단원", zh: "按主题编号的章节" },
    "Rechercher un chapitre...": { de: "Ein Kapitel suchen...", ko: "단원 검색...", zh: "搜索章节..." },
    "🏠 Tous les niveaux": { de: "🏠 Alle Niveaus", ko: "🏠 전체 레벨", zh: "🏠 所有等级" },
    "Le caractère et la personnalité": { de: "Charakter und Persönlichkeit", ko: "성격과 인성", zh: "性格与个性" },
    "La météo et le climat": { de: "Wetter und Klima", ko: "날씨와 기후", zh: "天气与气候" },
    "Nature et environnement": { de: "Natur und Umwelt", ko: "자연과 환경", zh: "自然与环境" },
    "La santé": { de: "Die Gesundheit", ko: "건강", zh: "健康" },
    "L'apparence": { de: "Das Aussehen", ko: "외모", zh: "外貌" },
    "Les vêtements et la mode": { de: "Kleidung und Mode", ko: "옷과 패션", zh: "服装与时尚" },
    "La maison et le logement": { de: "Haus und Wohnen", ko: "집과 주거", zh: "住房与居住" },
    "Les repas à la maison": { de: "Die Mahlzeiten zu Hause", ko: "집에서 먹는 식사", zh: "家里的三餐" },
    "Loisirs, jeux et sports": { de: "Freizeit, Spiele und Sport", ko: "여가, 놀이, 스포츠", zh: "休闲、游戏与运动" },
    "Transports et circulation": { de: "Verkehr und Verkehrsmittel", ko: "교통과 통행", zh: "交通与出行" },
    "Le tourisme et les vacances": { de: "Tourismus und Urlaub", ko: "관광과 휴가", zh: "旅游与假期" },
    "L'enseignement": { de: "Das Bildungswesen", ko: "교육", zh: "教育" },
    "Vie professionnelle + informatique": { de: "Berufsleben + Informatik", ko: "직장 생활 + 컴퓨터", zh: "职业生活 + 信息技术" },
    "Le multimédia": { de: "Die Multimedia-Welt", ko: "멀티미디어", zh: "多媒体" },
    "L'argent et la banque": { de: "Geld und Bank", ko: "돈과 은행", zh: "金钱与银行" },
    "Diversité et société": { de: "Vielfalt und Gesellschaft", ko: "다양성과 사회", zh: "多样性与社会" },
    "Questions de société et faits divers": { de: "Gesellschaftsfragen und Vermischtes", ko: "사회 문제와 사건 사고", zh: "社会议题与社会新闻" },
    "La presse et la vie politique": { de: "Presse und politisches Leben", ko: "언론과 정치", zh: "新闻与政治生活" },
    "La communication": { de: "Die Kommunikation", ko: "의사소통", zh: "交流沟通" },
    "L'art et la culture": { de: "Kunst und Kultur", ko: "예술과 문화", zh: "艺术与文化" },
    "8 dossiers : un article original, son lexique, des exercices et de la production.": { de: "8 Dossiers: ein Originalartikel, sein Wortschatz, Übungen und eigene Produktion.", ko: "8개 자료집: 원문 기사, 관련 어휘, 연습 문제, 작문·말하기 과제.", zh: "8 个专题：一篇原文文章、配套词汇、练习与产出任务。" },
    "Éducation — L'école et l'argent": { de: "Bildung — Die Schule und das Geld", ko: "교육 — 학교와 돈", zh: "教育 —— 学校与金钱" },
    "Santé — La science et ses titres": { de: "Gesundheit — Die Wissenschaft und ihre Schlagzeilen", ko: "건강 — 과학과 그 표제들", zh: "健康 —— 科学与它的标题" },
    "Écologie — Le climat et ses remèdes": { de: "Ökologie — Das Klima und seine Gegenmittel", ko: "환경 — 기후와 그 해법", zh: "生态 —— 气候及其对策" },
    "Français — La langue et ses gendarmes": { de: "Französisch — Die Sprache und ihre Hüter", ko: "프랑스어 — 언어와 그 감시자들", zh: "法语 —— 语言与它的守卫者" },
    "Immigration — Les mots du déplacement": { de: "Einwanderung — Die Wörter der Migration", ko: "이민 — 이동을 가리키는 말들", zh: "移民 —— 迁徙的词语" },
    "Travail — Le travail et ses euphémismes": { de: "Arbeit — Die Arbeit und ihre Beschönigungen", ko: "노동 — 일과 그 완곡어법", zh: "工作 —— 工作及其委婉语" },
    "Technologie — La machine et ses verbes humains": { de: "Technologie — Die Maschine und ihre menschlichen Verben", ko: "기술 — 기계와 인간적인 동사들", zh: "科技 —— 机器与它那些拟人的动词" },
    "Tourisme — Le voyage et ses décors": { de: "Tourismus — Die Reise und ihre Kulissen", ko: "관광 — 여행과 그 배경", zh: "旅游 —— 旅行与它的布景" },
    "🗣️ Ateliers B1/B2": { de: "🗣️ Workshops B1/B2", ko: "🗣️ 워크숍 B1/B2", zh: "🗣️ 工作坊 B1/B2" },
    "🗣️ Ateliers": { de: "🗣️ Workshops", ko: "🗣️ 워크숍", zh: "🗣️ 工作坊" },
    "Ateliers numérotés": { de: "Nummerierte Workshops", ko: "번호순 워크숍", zh: "编号工作坊" },
    "Rechercher un atelier...": { de: "Einen Workshop suchen...", ko: "워크숍 검색...", zh: "搜索工作坊..." },
    "Poser des questions": { de: "Fragen stellen", ko: "질문하기", zh: "提出问题" },
    "🗣️ Workshops B1/B2": { de: "🗣️ Workshops B1/B2", ko: "🗣️ 워크숍 B1/B2", zh: "🗣️ 工作坊 B1/B2" },
    "Ateliers de production écrite et orale — niveau B1/B2": { de: "Workshops für schriftlichen und mündlichen Ausdruck — Niveau B1/B2", ko: "쓰기·말하기 표현 워크숍 — B1/B2 수준", zh: "书面与口语表达工作坊 —— B1/B2 等级" },
    "Ateliers": { de: "Workshops", ko: "워크숍", zh: "工作坊" },
    "Poser des questions.": { de: "Fragen stellen.", ko: "질문하기.", zh: "提出问题。" },
    "1 atelier": { de: "1 Workshop", ko: "워크숍 1개", zh: "1 个工作坊" },
    "Ateliers de production pour les niveaux B1 et B2": { de: "Produktions-Workshops für die Niveaus B1 und B2", ko: "B1·B2 수준의 표현 워크숍", zh: "面向 B1 和 B2 等级的产出工作坊" },
    "🎓 Ateliers C1/C2": { de: "🎓 Workshops C1/C2", ko: "🎓 워크숍 C1/C2", zh: "🎓 工作坊 C1/C2" },
    "🎓 Ateliers": { de: "🎓 Workshops", ko: "🎓 워크숍", zh: "🎓 工作坊" },
    "Faire une synthèse écrite": { de: "Eine schriftliche Synthese verfassen", ko: "요약문 작성하기", zh: "撰写书面综述" },
    "Donner une opinion": { de: "Eine Meinung äußern", ko: "의견 말하기", zh: "表达观点" },
    "Argumenter et convaincre": { de: "Argumentieren und überzeugen", ko: "논증하고 설득하기", zh: "论证与说服" },
    "Atelier de style": { de: "Stil-Workshop", ko: "문체 워크숍", zh: "文体工作坊" },
    "🎓 Workshops C1/C2": { de: "🎓 Workshops C1/C2", ko: "🎓 워크숍 C1/C2", zh: "🎓 工作坊 C1/C2" },
    "Ateliers de production écrite et orale — niveau C1/C2": { de: "Workshops für schriftlichen und mündlichen Ausdruck — Niveau C1/C2", ko: "쓰기·말하기 표현 워크숍 — C1/C2 수준", zh: "书面与口语表达工作坊 —— C1/C2 等级" },
    "Faire une synthèse écrite, donner une opinion.": { de: "Eine schriftliche Synthese verfassen, eine Meinung äußern.", ko: "요약문 작성하기, 의견 말하기.", zh: "撰写书面综述，表达观点。" },
    "4 ateliers": { de: "4 Workshops", ko: "워크숍 4개", zh: "4 个工作坊" },
    "Ateliers de production pour les niveaux C1 et C2": { de: "Produktions-Workshops für die Niveaus C1 und C2", ko: "C1·C2 수준의 표현 워크숍", zh: "面向 C1 和 C2 等级的产出工作坊" },
    "Entraîne-toi à l'oral et à l'écrit avec une IA : sujets nouveaux, chronomètre et correction de ta réponse.": { de: "Übe mündlich und schriftlich mit einer KI: neue Themen, Stoppuhr und Korrektur deiner Antwort.", ko: "AI와 함께 말하기와 쓰기를 연습하세요: 새로운 주제, 타이머, 답변 첨삭까지.", zh: "用 AI 练习口语和写作：全新题目、计时器，还会批改你的答案。" },
    "🤖 Tâche 1": { de: "🤖 Aufgabe 1", ko: "🤖 과제 1", zh: "🤖 任务 1" },
    "🤖 Tâche 2": { de: "🤖 Aufgabe 2", ko: "🤖 과제 2", zh: "🤖 任务 2" },
    "🤖 Tâche 3": { de: "🤖 Aufgabe 3", ko: "🤖 과제 3", zh: "🤖 任务 3" },
    "Production écrite": { de: "Schriftlicher Ausdruck", ko: "쓰기", zh: "书面表达" },
    "Tâche 1": { de: "Aufgabe 1", ko: "과제 1", zh: "任务 1" },
    "Tâche 2": { de: "Aufgabe 2", ko: "과제 2", zh: "任务 2" },
    "Tâche 3": { de: "Aufgabe 3", ko: "과제 3", zh: "任务 3" },
    "🤖 Assistant IA": { de: "🤖 KI-Assistent", ko: "🤖 AI 어시스턴트", zh: "🤖 AI 助手" },
    "1 · Un sujet d'entraînement": { de: "1 · Ein Übungsthema", ko: "1 · 연습 주제", zh: "1 · 一个练习题目" },
    "L'IA crée un sujet nouveau à chaque clic. Pour le TEF, il s'affiche comme une vraie annonce, au format de l'examen, avec des pistes, des expressions utiles et un modèle.": { de: "Die KI erstellt bei jedem Klick ein neues Thema. Für den TEF erscheint es als echte Anzeige im Prüfungsformat, mit Anregungen, nützlichen Wendungen und einem Muster.", ko: "클릭할 때마다 AI가 새 주제를 만듭니다. TEF의 경우 실제 광고문처럼 시험 형식에 맞춰 제시되며, 아이디어와 유용한 표현, 모범 답안이 함께 나옵니다.", zh: "每点击一次，AI 都会生成一个新题目。TEF 的题目会以真实启事的形式按考试格式呈现，并附上思路、实用表达和范文。" },
    "✨ Générer un sujet": { de: "✨ Ein Thema erzeugen", ko: "✨ 주제 생성하기", zh: "✨ 生成题目" },
    "2 · Le chronomètre": { de: "2 · Die Stoppuhr", ko: "2 · 타이머", zh: "2 · 计时器" },
    "Les temps officiels de l'épreuve.": { de: "Die offiziellen Zeiten der Prüfung.", ko: "시험의 공식 제한 시간.", zh: "考试的官方时间。" },
    "3 · Ma réponse, corrigée": { de: "3 · Meine Antwort, korrigiert", ko: "3 · 첨삭된 내 답안", zh: "3 · 我的答案，已批改" },
    "Écris ta réponse (ou dicte-la au micro). L'IA estime ton niveau, corrige chaque erreur avec une explication, propose une version améliorée, puis liste tes points à travailler et te donne des exercices pour les reprendre.": { de: "Schreib deine Antwort (oder diktiere sie ins Mikrofon). Die KI schätzt dein Niveau ein, korrigiert jeden Fehler mit einer Erklärung, schlägt eine verbesserte Fassung vor und listet dann deine Schwachstellen auf, mit Übungen, um sie anzugehen.", ko: "답을 쓰거나 마이크로 말해 보세요. AI가 수준을 가늠하고, 오류마다 설명과 함께 고쳐 주며, 개선된 문장을 제안한 뒤 보완할 점과 그에 맞는 연습 문제를 정리해 줍니다.", zh: "写下你的答案（或用麦克风口述）。AI 会评估你的水平，逐条纠错并解释原因，给出改进版本，然后列出你需要加强的地方并配上练习。" },
    "✅ Corriger ma réponse": { de: "✅ Meine Antwort korrigieren", ko: "✅ 내 답안 첨삭받기", zh: "✅ 批改我的答案" },
    "🎙️ Dicter": { de: "🎙️ Diktieren", ko: "🎙️ 음성 입력", zh: "🎙️ 口述" },
    "🎯 Points à travailler": { de: "🎯 Woran du arbeiten solltest", ko: "🎯 보완할 점", zh: "🎯 需要加强的地方" },
    "🏋️ Exercices pour m’entraîner": { de: "🏋️ Übungen zum Trainieren", ko: "🏋️ 연습 문제", zh: "🏋️ 用来训练的练习" },
    "✔ Vérifier": { de: "✔ Prüfen", ko: "✔ 확인", zh: "✔ 检查" },
    "Ta réponse…": { de: "Deine Antwort…", ko: "답을 입력하세요…", zh: "你的答案…" },
    "prioritaire": { de: "vorrangig", ko: "우선", zh: "优先" },
    "à revoir": { de: "zu wiederholen", ko: "복습 필요", zh: "需复习" },
    "secondaire": { de: "nachrangig", ko: "부차적", zh: "次要" },
    "📝 TCF examen": { de: "📝 TCF-Prüfung", ko: "📝 TCF 시험", zh: "📝 TCF 考试" },
    "Les trois épreuves du TCF Canada : expression orale, expression écrite et compréhension orale": { de: "Die drei Prüfungsteile des TCF Canada: mündlicher Ausdruck, schriftlicher Ausdruck und Hörverstehen", ko: "TCF Canada의 세 영역: 말하기, 쓰기, 듣기", zh: "TCF Canada 的三项考试：口语表达、书面表达和听力理解" },
    "TCF Canada": { de: "TCF Canada", ko: "TCF Canada", zh: "TCF Canada" },
    "🎙️ Expression orale": { de: "🎙️ Mündlicher Ausdruck", ko: "🎙️ 말하기", zh: "🎙️ 口语表达" },
    "✍️ Expression écrite": { de: "✍️ Schriftlicher Ausdruck", ko: "✍️ 쓰기", zh: "✍️ 书面表达" },
    "🎧 Compréhension orale": { de: "🎧 Hörverstehen", ko: "🎧 듣기 이해", zh: "🎧 听力理解" },
    "Ouvrir →": { de: "Öffnen →", ko: "열기 →", zh: "打开 →" },
    "Un site pour apprendre le français, à ton rythme": { de: "Eine Seite, um Französisch zu lernen, in deinem Tempo", ko: "자기 속도에 맞춰 프랑스어를 배우는 사이트", zh: "一个按自己节奏学法语的网站" },
    "1 · Learning Rules": { de: "1 · Lernregeln", ko: "1 · 학습 규칙", zh: "1 · 学习规则" },
    "📋 Learning Rules": { de: "📋 Lernregeln", ko: "📋 학습 규칙", zh: "📋 学习规则" },
    "2 · What to Expect": { de: "2 · Was dich erwartet", ko: "2 · 무엇을 기대할 수 있나", zh: "2 · 你可以期待什么" },
    "🔍 What to Expect": { de: "🔍 Was dich erwartet", ko: "🔍 무엇을 기대할 수 있나", zh: "🔍 你可以期待什么" },
    "3 · Ready to Learn": { de: "3 · Bereit zum Lernen", ko: "3 · 배울 준비 완료", zh: "3 · 准备开始学习" },
    "🚀 Ready to Learn": { de: "🚀 Bereit zum Lernen", ko: "🚀 배울 준비 완료", zh: "🚀 准备开始学习" },
    "Choose your level and start exploring the lessons.": { de: "Wähle dein Niveau und sieh dich in den Lektionen um.", ko: "레벨을 고르고 수업을 둘러보세요.", zh: "选择你的等级，开始浏览课程。" },
    "Lire →": { de: "Lesen →", ko: "읽기 →", zh: "阅读 →" },
    "Commencer →": { de: "Anfangen →", ko: "시작하기 →", zh: "开始 →" },
    "How We Work Together": { de: "Wie wir zusammenarbeiten", ko: "우리가 함께 공부하는 방식", zh: "我们如何一起学习" },
    "French lessons · Student guidelines": { de: "Französischunterricht · Hinweise für Lernende", ko: "프랑스어 수업 · 학생 안내", zh: "法语课程 · 学生须知" },
    "Punctuality, pricing and expectations — a few clear guidelines so we can both make the most of our time together.": { de: "Pünktlichkeit, Preise und Erwartungen — ein paar klare Hinweise, damit wir beide das Beste aus unserer gemeinsamen Zeit machen.", ko: "시간 약속, 수업료, 기대하는 바 — 우리 둘 다 함께하는 시간을 가장 잘 쓰기 위한 몇 가지 분명한 안내입니다.", zh: "守时、价格与期望 —— 几条清楚的说明，让我们都能充分利用在一起的时间。" },
    "These guidelines are an improvement I'm introducing to strengthen the student–teacher relationship, avoid misunderstandings, and make sure we can both manage our time in a fair and respectful way.": { de: "Diese Hinweise sind eine Verbesserung, die ich einführe, um die Beziehung zwischen Lernenden und Lehrerin zu stärken, Missverständnisse zu vermeiden und sicherzustellen, dass wir beide unsere Zeit fair und respektvoll einteilen können.", ko: "이 안내는 학생과 교사의 관계를 더 단단히 하고, 오해를 줄이며, 서로의 시간을 공정하고 존중하는 방식으로 관리하기 위해 제가 새로 마련한 것입니다.", zh: "这些说明是我新增的改进，目的是加强师生关系、避免误解，并确保我们双方都能公平而互相尊重地安排时间。" },
    "My goal is to continue providing a flexible and comfortable learning environment, while also keeping things organized. For our student–teacher relationship to be positive and sustainable, it's important that both our time and commitment are valued equally.": { de: "Mein Ziel ist es, weiterhin eine flexible und angenehme Lernumgebung zu bieten und zugleich für Ordnung zu sorgen. Damit unsere Beziehung als Lernende und Lehrerin positiv und tragfähig bleibt, ist es wichtig, dass unsere Zeit und unser Engagement gleichermaßen wertgeschätzt werden.", ko: "저는 유연하고 편안한 학습 환경을 계속 제공하면서도 수업을 잘 정돈해 두고자 합니다. 학생과 교사의 관계가 긍정적이고 오래 이어지려면 서로의 시간과 노력이 똑같이 존중받아야 합니다.", zh: "我的目标是继续提供灵活而舒适的学习环境，同时把事情安排得井然有序。要让师生关系既正向又能长久，我们的时间和投入都应该被同等重视。" },
    "Punctuality & rescheduling": { de: "Pünktlichkeit und Terminverschiebung", ko: "시간 약속과 일정 변경", zh: "守时与改期" },
    "Up to 15 minutes late": { de: "Bis zu 15 Minuten Verspätung", ko: "15분 이내 지각", zh: "迟到 15 分钟以内" },
    "Lesson goes ahead": { de: "Der Unterricht findet statt", ko: "수업은 그대로 진행", zh: "课程照常进行" },
    "If you are up to 15 minutes late, we can still have the lesson during the remaining time. The lesson will not automatically be extended to make up for the delay, as I may have other students scheduled after you.": { de: "Wenn du bis zu 15 Minuten zu spät kommst, können wir den Unterricht in der verbleibenden Zeit trotzdem halten. Die Stunde wird nicht automatisch verlängert, um die Verspätung auszugleichen, da nach dir weitere Lernende eingeplant sein können.", ko: "15분 이내로 늦으면 남은 시간 동안 수업을 진행할 수 있습니다. 다만 뒤에 다른 학생의 수업이 있을 수 있어, 지각한 만큼 수업이 자동으로 연장되지는 않습니다.", zh: "如果你迟到 15 分钟以内，我们仍可以用剩下的时间上课。课程不会为了补回迟到而自动延长，因为你之后可能还排了别的学生。" },
    "More than 15 minutes late without prior notice": { de: "Mehr als 15 Minuten Verspätung ohne vorherige Nachricht", ko: "사전 연락 없이 15분 넘게 지각", zh: "未提前告知且迟到超过 15 分钟" },
    "Counts as taken": { de: "Gilt als genommen", ko: "수업한 것으로 간주", zh: "视为已上课" },
    "If more than 15 minutes have passed and I haven't received any message from you, I will consider the lesson cancelled and completed, so it cannot be rescheduled.": { de: "Wenn mehr als 15 Minuten vergangen sind und ich keine Nachricht von dir bekommen habe, betrachte ich die Stunde als abgesagt und abgehalten; sie kann also nicht nachgeholt werden.", ko: "15분이 지나도록 아무 연락이 없으면 그 수업은 취소되었고 진행된 것으로 간주하며, 다시 잡을 수 없습니다.", zh: "如果已经过了 15 分钟而我没有收到你的任何消息，我会视这节课为取消且已完成，因此无法改期。" },
    "Need to cancel or reschedule?": { de: "Musst du absagen oder verschieben?", ko: "취소하거나 일정을 바꿔야 하나요?", zh: "需要取消或改期？" },
    "If an emergency or genuinely unexpected situation comes up, you can contact me even up to 1 hour before the lesson. In these cases, I will do my best to help you find another time.": { de: "Wenn ein Notfall oder eine wirklich unvorhergesehene Situation eintritt, kannst du mich noch bis zu 1 Stunde vor dem Unterricht erreichen. In diesen Fällen tue ich mein Bestes, einen anderen Termin für dich zu finden.", ko: "급한 일이나 정말 예기치 못한 상황이 생기면 수업 1시간 전까지도 연락할 수 있습니다. 그런 경우에는 다른 시간을 찾도록 최선을 다하겠습니다.", zh: "如果遇到紧急或确实意外的情况，你最晚可以在上课前 1 小时联系我。这种情况下，我会尽力帮你另找时间。" },
    "Normally, the platform only allows changes to be made up to 12 hours before the lesson. However, I completely understand that unexpected situations can sometimes happen, so whenever possible, I prefer to give you a little extra flexibility and find a solution together.": { de: "Normalerweise erlaubt die Plattform Änderungen nur bis 12 Stunden vor dem Unterricht. Mir ist aber völlig klar, dass manchmal Unerwartetes passiert, deshalb gebe ich dir, wann immer es geht, lieber etwas mehr Spielraum und suche gemeinsam mit dir nach einer Lösung.", ko: "보통 플랫폼에서는 수업 12시간 전까지만 변경할 수 있습니다. 하지만 예상치 못한 일이 생길 수 있다는 걸 충분히 이해하기에, 가능하면 조금 더 여유를 두고 함께 해결책을 찾는 편을 택합니다.", zh: "平台通常只允许在课前 12 小时之前修改。不过我完全理解有时会发生意外，所以只要有可能，我更愿意多给你一点弹性，和你一起找出办法。" },
    "If you forgot about the lesson or couldn't attend": { de: "Wenn du den Unterricht vergessen hast oder nicht kommen konntest", ko: "수업을 잊었거나 참석하지 못한 경우", zh: "如果你忘了上课或无法出席" },
    "If you forgot that you had a lesson or were unable to attend and I did not receive any prior notice, the lesson will be considered cancelled and cannot be rescheduled.": { de: "Wenn du vergessen hast, dass du Unterricht hattest, oder nicht teilnehmen konntest und ich keine vorherige Nachricht erhalten habe, gilt die Stunde als abgesagt und kann nicht nachgeholt werden.", ko: "수업이 있다는 걸 잊었거나 참석하지 못했고 사전 연락도 없었다면, 그 수업은 취소된 것으로 보며 다시 잡을 수 없습니다.", zh: "如果你忘记了有课，或无法出席且我没有收到任何事先通知，这节课将视为取消，且无法改期。" },
    "It's completely understandable if something unexpected happens from time to time. What matters most is keeping good communication. If you can let me know in advance, even at short notice, it will always make it much easier for us to find a solution.": { de: "Es ist völlig verständlich, wenn ab und zu etwas Unerwartetes dazwischenkommt. Am wichtigsten ist, dass wir gut in Kontakt bleiben. Wenn du mir vorher Bescheid sagen kannst, auch kurzfristig, finden wir sehr viel leichter eine Lösung.", ko: "가끔 예상치 못한 일이 생기는 건 충분히 이해합니다. 가장 중요한 건 소통을 잘 유지하는 것입니다. 촉박하더라도 미리 알려 주시면 해결책을 찾기가 훨씬 쉬워집니다.", zh: "偶尔出现意外完全可以理解。最重要的是保持良好的沟通。只要你能提前告诉我，哪怕很临时，我们都更容易找到解决办法。" },
    "Both our time matters": { de: "Unsere beider Zeit zählt", ko: "우리 둘의 시간 모두 소중합니다", zh: "我们双方的时间都重要" },
    "When a student doesn't show up without notice, that time has been reserved for them and I can no longer offer it to another student. So even if the lesson doesn't take place, that time represents availability that was specifically set aside for you.": { de: "Wenn jemand ohne Bescheid nicht erscheint, war diese Zeit für ihn reserviert und ich kann sie niemand anderem mehr anbieten. Auch wenn der Unterricht nicht stattfindet, steht diese Zeit also für Verfügbarkeit, die eigens für dich freigehalten wurde.", ko: "학생이 연락 없이 오지 않으면 그 시간은 이미 그 학생을 위해 비워 둔 시간이라 다른 학생에게 내줄 수 없습니다. 그래서 수업이 이루어지지 않더라도 그 시간은 오직 당신을 위해 마련해 둔 시간입니다.", zh: "当学生没有通知就缺席时，那段时间是为他保留的，我已无法再提供给别人。所以即使课没有上成，那段时间仍代表着专门为你空出的可用时间。" },
    "Your time matters, and so does mine. Just as I respect your time and circumstances, I hope we can mutually respect our commitments.": { de: "Deine Zeit zählt, und meine ebenso. So wie ich deine Zeit und deine Umstände achte, hoffe ich, dass wir unsere Zusagen gegenseitig respektieren können.", ko: "당신의 시간도, 제 시간도 소중합니다. 제가 당신의 시간과 사정을 존중하듯, 우리 서로의 약속도 함께 존중할 수 있기를 바랍니다.", zh: "你的时间很重要，我的时间同样重要。正如我尊重你的时间与处境，我也希望我们能彼此尊重各自的承诺。" },
    "Pricing": { de: "Preise", ko: "수업료", zh: "价格" },
    "Pricing & price stability": { de: "Preise und Preisstabilität", ko: "수업료와 가격 안정성", zh: "价格与价格稳定" },
    "Your rate is locked": { de: "Dein Preis ist festgeschrieben", ko: "당신의 수업료는 그대로 유지됩니다", zh: "你的价格已锁定" },
    "One of the advantages of studying with me is that I value consistency and transparency, not only in the lessons themselves, but also when it comes to pricing.": { de: "Einer der Vorteile, bei mir zu lernen, ist, dass mir Beständigkeit und Transparenz wichtig sind — nicht nur im Unterricht selbst, sondern auch beim Preis.", ko: "저와 공부할 때의 장점 하나는, 수업 자체뿐 아니라 수업료에서도 일관성과 투명성을 중요하게 여긴다는 점입니다.", zh: "跟我学习的好处之一，是我重视一致与透明 —— 不只体现在课堂上，也体现在价格上。" },
    "The price you book at will remain your price — I will respect the same rate for you as long as you continue your lessons with me, even if my standard price for new students changes in the future.": { de: "Der Preis, zu dem du buchst, bleibt dein Preis — ich behalte ihn für dich bei, solange du deinen Unterricht bei mir fortsetzt, auch wenn sich mein Standardpreis für neue Lernende später ändert.", ko: "예약할 때의 가격이 계속 당신의 가격이 됩니다. 앞으로 신규 학생에게 적용되는 기본 수업료가 바뀌더라도, 저와 수업을 이어 가는 한 같은 금액을 유지해 드립니다.", zh: "你预订时的价格就一直是你的价格 —— 只要你继续跟我上课，我都会为你保留同样的费率，即使我对新学生的标准价格今后有所调整。" },
    "I believe this is important because building a long-term learning relationship should come with a sense of stability and trust. You shouldn't have to worry about your lesson price changing unexpectedly just because my general rates are updated.": { de: "Ich halte das für wichtig, weil eine langfristige Lernbeziehung mit einem Gefühl von Stabilität und Vertrauen einhergehen sollte. Du sollst dir keine Sorgen machen müssen, dass sich dein Unterrichtspreis unerwartet ändert, nur weil meine allgemeinen Tarife aktualisiert werden.", ko: "장기적인 학습 관계에는 안정감과 신뢰가 따라야 한다고 믿기에 이 점을 중요하게 생각합니다. 제 일반 요금이 조정된다는 이유만으로 당신의 수업료가 갑자기 바뀔까 걱정할 필요는 없습니다.", zh: "我认为这很重要，因为长期的学习关系理应伴随着稳定感和信任。你不应该因为我的整体价格更新，就担心自己的课时费会突然变动。" },
    "At the same time, this means that the price you see when booking reflects the value of the lessons, preparation, materials, and time I dedicate to your learning.": { de: "Zugleich bedeutet das: Der Preis, den du beim Buchen siehst, spiegelt den Wert des Unterrichts, der Vorbereitung, der Materialien und der Zeit wider, die ich deinem Lernen widme.", ko: "동시에 이는 예약할 때 보이는 가격이 수업과 준비, 자료, 그리고 당신의 학습에 들이는 제 시간의 가치를 반영한다는 뜻이기도 합니다.", zh: "与此同时，这也意味着你在预订时看到的价格，反映了课程、备课、资料，以及我为你的学习所投入的时间的价值。" },
    "My goal is to build long-term relationships with my students, rather than constantly changing prices. I want you to feel that when you choose to continue learning with me, you are also choosing a stable and predictable learning experience. 🤍": { de: "Mein Ziel ist es, langfristige Beziehungen zu meinen Lernenden aufzubauen, statt ständig die Preise zu ändern. Du sollst spüren: Wenn du dich entscheidest, weiter bei mir zu lernen, entscheidest du dich auch für eine stabile und verlässliche Lernerfahrung. 🤍", ko: "저는 수시로 가격을 바꾸기보다 학생들과 오래가는 관계를 쌓고 싶습니다. 저와 계속 공부하기로 할 때, 안정적이고 예측 가능한 학습 경험도 함께 선택하는 것이라고 느끼시면 좋겠습니다. 🤍", zh: "我的目标是和学生建立长期的关系，而不是频繁变动价格。我希望你感受到：当你选择继续跟我学习，你同时也选择了一种稳定、可预期的学习体验。🤍" },
    "Working together": { de: "Zusammenarbeiten", ko: "함께 공부하기", zh: "一起努力" },
    "Your role & my role": { de: "Deine Rolle und meine Rolle", ko: "당신의 역할과 저의 역할", zh: "你的角色与我的角色" },
    "TEF / TCF prep": { de: "Vorbereitung auf TEF / TCF", ko: "TEF / TCF 대비", zh: "TEF / TCF 备考" },
    "Especially for TEF/TCF preparation, my role is to provide you with a clear structure, personalized materials, strategies, feedback, and guidance throughout your preparation.": { de: "Besonders bei der Vorbereitung auf TEF/TCF besteht meine Rolle darin, dir während der gesamten Vorbereitung eine klare Struktur, persönlich zugeschnittene Materialien, Strategien, Rückmeldung und Orientierung zu geben.", ko: "특히 TEF/TCF 준비에서 제 역할은 준비 기간 내내 명확한 학습 구조와 맞춤 자료, 전략, 피드백과 방향을 제공하는 것입니다.", zh: "尤其是在 TEF/TCF 备考中，我的角色是在整个准备过程中为你提供清晰的结构、个性化的材料、应试策略、反馈与指导。" },
    "What I bring": { de: "Was ich einbringe", ko: "제가 하는 일", zh: "我带来的" },
    "An important part of my job as your tutor is to identify and highlight the areas that need improvement, including recurring mistakes, weaknesses, and gaps in your French. I will provide you with as many tools, explanations, exercises, corrections, and resources as possible to help you understand these mistakes and actively work on them.": { de: "Ein wichtiger Teil meiner Arbeit als deine Lehrerin ist es, die Bereiche zu erkennen und aufzuzeigen, die Verbesserung brauchen — wiederkehrende Fehler, Schwächen und Lücken in deinem Französisch. Ich gebe dir so viele Werkzeuge, Erklärungen, Übungen, Korrekturen und Materialien wie möglich, damit du diese Fehler verstehst und aktiv daran arbeitest.", ko: "교사로서 제 일의 큰 부분은 개선이 필요한 지점을 찾아 짚어 주는 것입니다. 반복되는 실수, 약한 부분, 프랑스어에서 비어 있는 부분을 말이지요. 그 실수를 이해하고 적극적으로 고쳐 나갈 수 있도록 가능한 한 많은 도구와 설명, 연습, 첨삭, 자료를 드리겠습니다.", zh: "作为你的老师，我工作的重要一环是找出并指出需要改进的地方，包括反复出现的错误、薄弱之处以及你法语中的空白。我会尽可能多地提供工具、讲解、练习、批改和资料，帮助你理解这些错误并主动去克服。" },
    "My goal is not simply to correct you during class, but to help you understand": { de: "Mein Ziel ist nicht, dich im Unterricht nur zu korrigieren, sondern dir zu helfen zu verstehen,", ko: "제 목표는 수업 중에 단순히 고쳐 주는 것이 아니라, 다음을 이해하도록 돕는 것입니다:", zh: "我的目标不只是在课上纠正你，而是帮助你明白" },
    "why": { de: "warum", ko: "왜", zh: "为什么" },
    "you are making certain mistakes and give you the tools to avoid repeating them.": { de: "du bestimmte Fehler machst, und dir die Mittel zu geben, sie nicht zu wiederholen.", ko: "특정 실수를 하게 되는지, 그리고 그것을 되풀이하지 않도록 방법을 드리는 것입니다.", zh: "你会犯某些错误，并给你避免重复的方法。" },
    "What you bring": { de: "Was du einbringst", ko: "당신이 하는 일", zh: "你带来的" },
    "Your progress also depends on the work you put in outside of our lessons. Our classes are an important part of the process, but consistent practice, reviewing corrections, completing assigned work, and using French regularly will make a significant difference in your results.": { de: "Dein Fortschritt hängt auch von der Arbeit ab, die du außerhalb des Unterrichts leistest. Unsere Stunden sind ein wichtiger Teil des Prozesses, aber regelmäßiges Üben, das Durchsehen von Korrekturen, das Erledigen der Aufgaben und der regelmäßige Gebrauch des Französischen machen für dein Ergebnis einen großen Unterschied.", ko: "당신의 발전은 수업 밖에서 들이는 노력에도 달려 있습니다. 수업은 과정의 중요한 한 부분이지만, 꾸준한 연습과 첨삭 복습, 과제 수행, 프랑스어를 자주 쓰는 일이 결과에 큰 차이를 만듭니다.", zh: "你的进步同样取决于课外付出的努力。课堂是过程中的重要一环，但持续练习、复习批改、完成布置的作业以及经常使用法语，才会让结果大不相同。" },
    "I will always do my best to give you the guidance and resources you need, but your progress is a shared effort.": { de: "Ich gebe immer mein Bestes, dir die Orientierung und die Materialien zu geben, die du brauchst — aber dein Fortschritt ist eine gemeinsame Anstrengung.", ko: "필요한 방향과 자료를 드리기 위해 언제나 최선을 다하겠습니다. 다만 발전은 함께 만들어 가는 일입니다.", zh: "我会始终尽力提供你所需的指导和资料 —— 但你的进步是我们共同的努力。" },
    "On my side, I commit to providing every student with all the resources, materials, and knowledge needed for their preparation. What I cannot guarantee is a specific exam result, as your results also depend on your consistency, starting level, available time, and individual progress.": { de: "Von meiner Seite verpflichte ich mich, jeder und jedem Lernenden alle Ressourcen, Materialien und Kenntnisse zu geben, die für die Vorbereitung nötig sind. Was ich nicht garantieren kann, ist ein bestimmtes Prüfungsergebnis, denn das hängt auch von deiner Beständigkeit, deinem Ausgangsniveau, deiner verfügbaren Zeit und deinem persönlichen Fortschritt ab.", ko: "제 쪽에서는 모든 학생에게 준비에 필요한 자료와 지식, 자원을 빠짐없이 드리겠다고 약속합니다. 다만 특정 시험 점수를 보장할 수는 없습니다. 결과는 꾸준함과 출발 수준, 쓸 수 있는 시간, 개인의 진전에도 달려 있기 때문입니다.", zh: "在我这边，我承诺为每一位学生提供备考所需的全部资源、材料和知识。我无法保证的是某个具体的考试成绩，因为结果同样取决于你的坚持、起点水平、可用时间和个人进度。" },
    "For more information about my methodology, lessons, materials, expectations, and how we will work together, please read": { de: "Mehr über meine Methodik, den Unterricht, die Materialien, die Erwartungen und unsere Zusammenarbeit findest du unter", ko: "제 교수법과 수업, 자료, 기대하는 바, 그리고 함께 공부하는 방식에 대해서는 다음을 읽어 주세요", zh: "关于我的教学方法、课程、资料、期望以及我们将如何合作，更多内容请阅读" },
    "“What to Expect”": { de: "„Was dich erwartet“", ko: "「무엇을 기대할 수 있나」", zh: "「你可以期待什么」" },
    "before starting your lessons. 💛": { de: "bevor du mit dem Unterricht beginnst. 💛", ko: "수업을 시작하기 전에요. 💛", zh: "然后再开始上课。💛" },
    "🤖 Assistant IA B1-B2": { de: "🤖 KI-Assistent B1-B2", ko: "🤖 AI 어시스턴트 B1-B2", zh: "🤖 AI 助手 B1-B2" },
    "🤖 Assistant IA TCF C1-C2": { de: "🤖 KI-Assistent TCF C1-C2", ko: "🤖 AI 어시스턴트 TCF C1-C2", zh: "🤖 AI 助手 TCF C1-C2" },
    "Assistant IA B1-B2": { de: "KI-Assistent B1-B2", ko: "AI 어시스턴트 B1-B2", zh: "AI 助手 B1-B2" },
    "Assistant IA TCF C1-C2": { de: "KI-Assistent TCF C1-C2", ko: "AI 어시스턴트 TCF C1-C2", zh: "AI 助手 TCF C1-C2" },
    "🤖 TEF · Tâche 1": { de: "🤖 TEF · Aufgabe 1", ko: "🤖 TEF · 과제 1", zh: "🤖 TEF · 任务 1" },
    "🤖 TEF · Tâche 2": { de: "🤖 TEF · Aufgabe 2", ko: "🤖 TEF · 과제 2", zh: "🤖 TEF · 任务 2" },
    "🤖 TCF · Tâche 2": { de: "🤖 TCF · Aufgabe 2", ko: "🤖 TCF · 과제 2", zh: "🤖 TCF · 任务 2" },
    "🤖 TCF · Tâche 3": { de: "🤖 TCF · Aufgabe 3", ko: "🤖 TCF · 과제 3", zh: "🤖 TCF · 任务 3" },
    "Workshops-B1/B2": { de: "Workshops B1/B2", ko: "워크숍 B1/B2", zh: "工作坊 B1/B2" },
    "Workshops-C1/C2": { de: "Workshops C1/C2", ko: "워크숍 C1/C2", zh: "工作坊 C1/C2" },
    "🇫🇷 Choisis ton niveau": { de: "🇫🇷 Wähle dein Niveau", ko: "🇫🇷 레벨을 선택하세요", zh: "🇫🇷 选择你的等级" },
    "Les niveaux suivent l'échelle du CECR, de A1 (débutant) à B2 (avancé)": { de: "Die Niveaus folgen dem GER, von A1 (Anfänger) bis B2 (fortgeschritten)", ko: "레벨은 유럽 공통 기준(CEFR)을 따르며, A1(입문)부터 B2(상급)까지 있습니다", zh: "等级依照欧洲共同语言参考标准（CEFR），从 A1（初学）到 B2（高级）" },
    "👥 Étudiants": { de: "👥 Lernende", ko: "👥 학생", zh: "👥 学生" },
    "Consulte ton suivi avec ton code et ton PIN personnel — chaque étudiant ne peut voir que ses propres informations.": { de: "Sieh deinen Lernstand mit deinem Code und deiner persönlichen PIN — jede und jeder sieht nur die eigenen Angaben.", ko: "코드와 개인 PIN으로 자신의 학습 기록을 확인하세요. 각 학생은 자기 정보만 볼 수 있습니다.", zh: "用你的代码和个人 PIN 查看自己的学习记录 —— 每位学生只能看到自己的信息。" },
    "Voir mon suivi →": { de: "Meinen Lernstand ansehen →", ko: "내 학습 기록 보기 →", zh: "查看我的学习记录 →" },
    "Les bases du français : alphabet, grammaire de base, vocabulaire du quotidien. Trois étapes : A1.1, A1.2 et A1.3.": { de: "Die Grundlagen des Französischen: Alphabet, Basisgrammatik, Alltagswortschatz. Drei Etappen: A1.1, A1.2 und A1.3.", ko: "프랑스어의 기초: 알파벳, 기본 문법, 일상 어휘. A1.1, A1.2, A1.3의 세 단계.", zh: "法语基础：字母、基础语法、日常词汇。三个阶段：A1.1、A1.2 和 A1.3。" },
    "A2 — Élémentaire": { de: "A2 — Grundlegend", ko: "A2 — 기초", zh: "A2 —— 基础级" },
    "Grammaire intermédiaire : pronoms y/en, COD/COI, imparfait, imparfait vs passé composé, relatifs simples, futur simple, hypothèse et plus encore.": { de: "Mittelstufen-Grammatik: die Pronomen y/en, direktes und indirektes Objekt, Imparfait, Imparfait vs. Passé composé, einfache Relativpronomen, Futur simple, Hypothese und mehr.", ko: "중급 문법: 대명사 y/en, 직접·간접 목적보어, 반과거, 반과거와 복합 과거의 비교, 단순 관계대명사, 단순 미래, 가정 등.", zh: "中级语法：代词 y/en、直接与间接宾语、未完成过去时、未完成过去时与复合过去时的区别、简单关系代词、简单将来时、假设等等。" },
    "📝 TCF — Expression orale · Tâche 1": { de: "📝 TCF — Mündlicher Ausdruck · Aufgabe 1", ko: "📝 TCF — 말하기 · 과제 1", zh: "📝 TCF —— 口语表达 · 任务 1" },
    "L'entretien dirigé : 2 minutes sans préparation, 75 questions sur vous, grammaire, connecteurs, méthode et chronomètre.": { de: "Das geführte Gespräch: 2 Minuten ohne Vorbereitung, 75 Fragen über dich, Grammatik, Konnektoren, Methode und Stoppuhr.", ko: "유도 면접: 준비 없이 2분, 자신에 관한 질문 75개, 문법, 연결어, 방법, 타이머까지.", zh: "引导式面谈：无准备时间的 2 分钟、75 道关于你自己的问题、语法、连接词、方法和计时器。" },
    "📝 TCF — Expression orale · Tâche 2": { de: "📝 TCF — Mündlicher Ausdruck · Aufgabe 2", ko: "📝 TCF — 말하기 · 과제 2", zh: "📝 TCF —— 口语表达 · 任务 2" },
    "L'exercice en interaction : 2 minutes de préparation puis 3 min 30 d'échange, 49 sujets, questions ou arguments pour convaincre.": { de: "Die Interaktionsaufgabe: 2 Minuten Vorbereitung, dann 3 Min. 30 Austausch, 49 Themen, Fragen oder Argumente zum Überzeugen.", ko: "상호작용 과제: 준비 2분 뒤 3분 30초 대화, 주제 49개, 질문하거나 설득할 논거까지.", zh: "互动任务：2 分钟准备，随后 3 分 30 秒的交流，49 个题目，用来提问或说服的论点。" },
    "📝 TCF — Expression orale · Tâche 3": { de: "📝 TCF — Mündlicher Ausdruck · Aufgabe 3", ko: "📝 TCF — 말하기 · 과제 3", zh: "📝 TCF —— 口语表达 · 任务 3" },
    "L'expression d'un point de vue : 4 min 30 en continu, 10 sujets avec plan recommandé, pistes et vocabulaire B2/C1.": { de: "Den eigenen Standpunkt darlegen: 4 Min. 30 am Stück, 10 Themen mit empfohlenem Aufbau, Anregungen und Wortschatz B2/C1.", ko: "관점 표현하기: 쉬지 않고 4분 30초, 권장 구성이 있는 주제 10개, 아이디어와 B2/C1 어휘.", zh: "表达个人观点：连续 4 分 30 秒、10 个附推荐提纲的题目、思路与 B2/C1 词汇。" },
    "Suivi": { de: "Lernstand", ko: "학습 기록", zh: "学习记录" },
    "Niveaux CECR": { de: "GER-Niveaus", ko: "CEFR 레벨", zh: "CEFR 等级" },
    "Lexique": { de: "Wortschatz", ko: "어휘", zh: "词汇" },
    "Préparation aux examens": { de: "Prüfungsvorbereitung", ko: "시험 대비", zh: "考试准备" },
    "20 chapitres thématiques (du caractère à l'art et la culture) et 8 dossiers B2-C1 — lexique avec audio, exercices et production.": { de: "20 Themenkapitel (vom Charakter bis zu Kunst und Kultur) und 8 Dossiers B2-C1 — Wortschatz mit Audio, Übungen und eigener Produktion.", ko: "주제별 20개 단원(성격부터 예술과 문화까지)과 B2-C1 자료집 8개 — 음성이 있는 어휘, 연습 문제, 표현 과제.", zh: "20 个主题章节（从性格到艺术与文化）和 8 个 B2-C1 专题 —— 带音频的词汇、练习与产出任务。" },
    "Grammaire : le conditionnel, le plus-que-parfait, l'hypothèse sur le présent et sur le passé, les relatifs composés, le comparatif et le superlatif, le subjonctif, le gérondif.": { de: "Grammatik: der Conditionnel, das Plus-que-parfait, die Hypothese in Gegenwart und Vergangenheit, die zusammengesetzten Relativpronomen, Komparativ und Superlativ, der Subjonctif, das Gérondif.", ko: "문법: 조건법, 대과거, 현재와 과거의 가정, 복합 관계대명사, 비교급과 최상급, 접속법, 제롱디프.", zh: "语法：条件式、愈过去时、现在与过去的假设、复合关系代词、比较级与最高级、虚拟式、副动词。" },
    "B1 — Intermédiaire": { de: "B1 — Mittelstufe", ko: "B1 — 중급", zh: "B1 —— 中级" },
    "Bientôt disponible": { de: "Bald verfügbar", ko: "곧 제공 예정", zh: "即将推出" },
    "La suite du parcours — pas encore de matériel publié pour ce niveau.": { de: "Die Fortsetzung des Wegs — für dieses Niveau ist noch kein Material veröffentlicht.", ko: "다음 단계입니다 — 이 레벨의 자료는 아직 공개되지 않았습니다.", zh: "学习之路的后续 —— 这个等级的材料尚未发布。" },
    "🎙️ TEF examen": { de: "🎙️ TEF-Prüfung", ko: "🎙️ TEF 시험", zh: "🎙️ TEF 考试" },
    "Préparation à l'épreuve d'expression orale du TEF — grammaire, connecteurs, méthode et 36 sujets d'entraînement avec chronomètre.": { de: "Vorbereitung auf den mündlichen Teil des TEF — Grammatik, Konnektoren, Methode und 36 Übungsthemen mit Stoppuhr.", ko: "TEF 말하기 영역 대비 — 문법, 연결어, 방법, 그리고 타이머가 있는 연습 주제 36개.", zh: "TEF 口语考试备考 —— 语法、连接词、方法，以及 36 个带计时器的练习题目。" },
    "✍️ TCF examen — Expression écrite": { de: "✍️ TCF-Prüfung — Schriftlicher Ausdruck", ko: "✍️ TCF 시험 — 쓰기", zh: "✍️ TCF 考试 —— 书面表达" },
    "Préparation à l'épreuve de production écrite du TCF Canada — les trois tâches, grammaire, formules de courriel, méthode et 30 sujets avec chronomètre et compteur de mots.": { de: "Vorbereitung auf den schriftlichen Teil des TCF Canada — die drei Aufgaben, Grammatik, E-Mail-Wendungen, Methode und 30 Themen mit Stoppuhr und Wortzähler.", ko: "TCF Canada 쓰기 영역 대비 — 세 과제, 문법, 이메일 표현, 방법, 그리고 타이머와 단어 수 계산기가 있는 주제 30개.", zh: "TCF Canada 写作考试备考 —— 三项任务、语法、邮件常用表达、方法，以及 30 个带计时器和字数统计的题目。" },
    "🎧 TCF examen — Compréhension orale": { de: "🎧 TCF-Prüfung — Hörverstehen", ko: "🎧 TCF 시험 — 듣기", zh: "🎧 TCF 考试 —— 听力理解" },
    "Préparation à l'épreuve de compréhension orale du TCF Canada — le format, la méthode, et un entraînement de 40 questions du A1 au C2 avec correction, transcription et explication du piège.": { de: "Vorbereitung auf das Hörverstehen des TCF Canada — das Format, die Methode und ein Training mit 40 Fragen von A1 bis C2, mit Korrektur, Transkription und Erklärung der Falle.", ko: "TCF Canada 듣기 영역 대비 — 시험 형식과 방법, 그리고 A1부터 C2까지 40문항 연습에 정답 해설, 전사, 함정 설명까지.", zh: "TCF Canada 听力考试备考 —— 考试形式、方法，以及从 A1 到 C2 的 40 道训练题，配有批改、文字稿和陷阱解析。" },
    "Learning Is Not a Race": { de: "Lernen ist kein Wettrennen", ko: "배움은 경주가 아닙니다", zh: "学习不是一场赛跑" },
    "My vision": { de: "Meine Vision", ko: "저의 생각", zh: "我的理念" },
    "· designed by a polyglot": { de: "· entworfen von einer Mehrsprachigen", ko: "· 다국어 사용자가 만든 과정", zh: "· 由一位多语者设计" },
    "Learning a language is a journey, not a race.": { de: "Eine Sprache zu lernen ist eine Reise, kein Wettrennen.", ko: "언어를 배우는 일은 여정이지 경주가 아닙니다.", zh: "学一门语言是一段旅程，不是一场赛跑。" },
    "I don't want to slow you down. I want to prevent you from wasting time.": { de: "Ich will dich nicht bremsen. Ich will verhindern, dass du Zeit verlierst.", ko: "당신을 늦추려는 게 아닙니다. 시간을 낭비하지 않게 하려는 것입니다.", zh: "我不想拖慢你，我想避免你浪费时间。" },
    "01 — 02 · The urgency": { de: "01 — 02 · Die Dringlichkeit", ko: "01 — 02 · 조급함", zh: "01 — 02 · 紧迫感" },
    "“I need to learn this language. And I need to learn it fast.”": { de: "„Ich muss diese Sprache lernen. Und ich muss sie schnell lernen.“", ko: "「이 언어를 배워야 해요. 그것도 빨리요.」", zh: "「我必须学会这门语言，而且要快。」" },
    "I understand it": { de: "Ich verstehe das", ko: "충분히 이해합니다", zh: "我理解" },
    "For work. For school. For moving abroad. For life. Wanting to progress quickly isn't a problem — it can actually be one of your greatest motivations.": { de: "Für die Arbeit. Für die Schule. Für den Umzug ins Ausland. Fürs Leben. Schnell vorankommen zu wollen ist kein Problem — es kann sogar eine deiner stärksten Antriebskräfte sein.", ko: "일 때문에, 학업 때문에, 이민 때문에, 삶 때문에. 빨리 늘고 싶은 마음은 문제가 아닙니다. 오히려 가장 큰 동기 중 하나일 수 있습니다.", zh: "为了工作。为了学业。为了出国生活。为了人生。想快速进步并不是问题 —— 它甚至可能是你最大的动力之一。" },
    "But there is a difference": { de: "Aber es gibt einen Unterschied", ko: "하지만 차이가 있습니다", zh: "但两者是有区别的" },
    "Between": { de: "Zwischen", ko: "무엇 사이의 차이냐면", zh: "介于" },
    "fast progress": { de: "schnellem Fortschritt", ko: "빠른 발전", zh: "快速进步" },
    "and": { de: "und", ko: "그리고", zh: "与" },
    "instant fluency": { de: "sofortiger Sprachbeherrschung", ko: "즉각적인 유창함", zh: "瞬间流利" },
    ". You can accelerate the process. You cannot skip the process.": { de: ". Du kannst den Prozess beschleunigen. Überspringen kannst du ihn nicht.", ko: ". 과정을 앞당길 수는 있어도 건너뛸 수는 없습니다.", zh: "之间。你可以加快这个过程，但无法跳过它。" },
    "03 — 04 · More lessons ≠ more fluency": { de: "03 — 04 · Mehr Unterricht ≠ mehr Sprachbeherrschung", ko: "03 — 04 · 수업이 많다고 유창해지지는 않습니다", zh: "03 — 04 · 课上得多 ≠ 说得更流利" },
    "Your brain doesn't learn by the hour.": { de: "Dein Gehirn lernt nicht nach Stundenzahl.", ko: "뇌는 시간 단위로 배우지 않습니다.", zh: "你的大脑不是按小时学习的。" },
    "10, 20, 30 lessons a month": { de: "10, 20, 30 Stunden im Monat", ko: "한 달에 10, 20, 30회 수업", zh: "每月 10、20、30 节课" },
    "More lessons can give you more opportunities to learn. They don't automatically make everything stick. Learning happens through exposure, repetition, practice and time.": { de: "Mehr Unterricht kann dir mehr Gelegenheiten zum Lernen geben. Er sorgt nicht automatisch dafür, dass alles hängen bleibt. Lernen entsteht durch Kontakt, Wiederholung, Übung und Zeit.", ko: "수업이 늘면 배울 기회도 늘어납니다. 그렇다고 모든 것이 저절로 남지는 않습니다. 배움은 노출과 반복, 연습, 그리고 시간을 통해 일어납니다.", zh: "课上得多，可以带来更多学习机会，却不会自动让一切都记住。学习来自接触、重复、练习和时间。" },
    "You build a system": { de: "Du baust ein System auf", ko: "체계를 세우는 일입니다", zh: "你在搭建一套系统" },
    "You don't memorize a language and simply “spit it out”. Something you understand today may take time before you can use it naturally. That's normal.": { de: "Man lernt eine Sprache nicht auswendig, um sie einfach „auszuspucken“. Etwas, das du heute verstehst, kann Zeit brauchen, bis du es natürlich verwendest. Das ist normal.", ko: "언어는 외워서 그대로 「뱉어 내는」 것이 아닙니다. 오늘 이해한 것도 자연스럽게 쓰기까지는 시간이 걸릴 수 있습니다. 그것이 정상입니다.", zh: "你不是把一门语言背下来然后「吐出来」。今天理解的东西，可能要过一段时间才能自然地用出来。这很正常。" },
    "Understand": { de: "Verstehen", ko: "이해하기", zh: "理解" },
    "Practice": { de: "Üben", ko: "연습하기", zh: "练习" },
    "Forget": { de: "Vergessen", ko: "잊어버리기", zh: "遗忘" },
    "Review": { de: "Wiederholen", ko: "복습하기", zh: "复习" },
    "Use": { de: "Benutzen", ko: "사용하기", zh: "使用" },
    "Automate": { de: "Automatisieren", ko: "자동화하기", zh: "自动化" },
    "05 — 06 · Knowing ≠ being able to use": { de: "05 — 06 · Wissen ≠ anwenden können", ko: "05 — 06 · 안다고 쓸 수 있는 건 아닙니다", zh: "05 — 06 · 知道 ≠ 会用" },
    "“When am I ever going to use this?”": { de: "„Wann soll ich das jemals brauchen?“", ko: "「이걸 언제 쓰게 되나요?」", zh: "「我到底什么时候会用到这个？」" },
    "Everything connects": { de: "Alles hängt zusammen", ko: "모든 것은 이어져 있습니다", zh: "一切都是相连的" },
    "Not everything you learn has to feel immediately useful. Some things are useful today. Some become useful later. And some prepare you for what comes next. A language isn't a list of isolated things to memorize.": { de: "Nicht alles, was du lernst, muss sich sofort nützlich anfühlen. Manches ist heute nützlich. Manches wird es später. Und manches bereitet dich auf das vor, was als Nächstes kommt. Eine Sprache ist keine Liste isolierter Dinge zum Auswendiglernen.", ko: "배우는 모든 것이 당장 쓸모 있게 느껴질 필요는 없습니다. 어떤 것은 오늘 유용하고, 어떤 것은 나중에 유용해지며, 어떤 것은 다음 단계를 준비시켜 줍니다. 언어는 따로 외워야 할 항목들의 목록이 아닙니다.", zh: "你学的东西不必都立刻显得有用。有些今天就有用，有些以后才有用，还有些是在为接下来的内容做铺垫。语言不是一串孤立待背的条目。" },
    "Different stages": { de: "Verschiedene Stufen", ko: "서로 다른 단계", zh: "不同的阶段" },
    "I can understand it. I can recognize it. I can explain the rule. And still not be able to use it spontaneously. That's normal.": { de: "Ich kann es verstehen. Ich kann es wiedererkennen. Ich kann die Regel erklären. Und trotzdem kann ich es nicht spontan benutzen. Das ist normal.", ko: "이해할 수 있고, 알아볼 수 있고, 규칙도 설명할 수 있습니다. 그런데도 즉흥적으로 쓰지는 못합니다. 그것이 정상입니다.", zh: "我能理解它，能认出它，还能讲出规则。但仍然无法脱口而出。这很正常。" },
    "Understanding": { de: "Verstehen", ko: "이해", zh: "理解" },
    "Recall": { de: "Abrufen", ko: "떠올리기", zh: "回想" },
    "Production": { de: "Produzieren", ko: "산출", zh: "产出" },
    "Automaticity": { de: "Automatismus", ko: "자동화", zh: "自动化" },
    "07 · Progress isn't linear": { de: "07 · Fortschritt verläuft nicht geradlinig", ko: "07 · 발전은 직선이 아닙니다", zh: "07 · 进步不是直线" },
    "Forgetting doesn't always mean you didn't learn.": { de: "Vergessen heißt nicht immer, dass du nichts gelernt hast.", ko: "잊었다고 해서 배우지 않은 것은 아닙니다.", zh: "忘记并不总意味着你没学会。" },
    "Learn": { de: "Lernen", ko: "배우기", zh: "学会" },
    "Recognize": { de: "Wiedererkennen", ko: "알아보기", zh: "认出" },
    "Forget again": { de: "Wieder vergessen", ko: "다시 잊기", zh: "再次遗忘" },
    "Sometimes your knowledge simply hasn't become automatic yet.": { de: "Manchmal ist dein Wissen einfach noch nicht automatisch geworden.", ko: "때로는 아는 것이 아직 자동화되지 않았을 뿐입니다.", zh: "有时只是你的知识还没有变成自动反应。" },
    "And sometimes progress is happening before you can actually feel it.": { de: "Und manchmal geschieht Fortschritt, bevor du ihn überhaupt spüren kannst.", ko: "그리고 때로는 느끼기도 전에 이미 나아가고 있습니다.", zh: "而有时，进步早在你能感觉到之前就已经发生了。" },
    "08 — 09 · Build. Don't restart.": { de: "08 — 09 · Bauen. Nicht neu anfangen.", ko: "08 — 09 · 쌓아 가세요. 다시 시작하지 말고.", zh: "08 — 09 · 往上搭建，别推倒重来。" },
    "Feeling stuck doesn't always mean the methodology isn't working.": { de: "Sich festzufahren heißt nicht immer, dass die Methode nicht funktioniert.", ko: "막힌 느낌이 든다고 해서 방법이 잘못된 것은 아닙니다.", zh: "感觉卡住，并不总代表方法行不通。" },
    "Teacher": { de: "Lehrkraft", ko: "선생님", zh: "老师" },
    "Textbook": { de: "Lehrbuch", ko: "교재", zh: "教材" },
    "App": { de: "App", ko: "앱", zh: "应用" },
    "Method": { de: "Methode", ko: "학습법", zh: "方法" },
    "Method…": { de: "Methode…", ko: "학습법…", zh: "方法…" },
    "Constantly changing makes you repeat things you've already studied. You may spend your time starting over instead of building forward.": { de: "Ständiges Wechseln lässt dich wiederholen, was du schon gelernt hast. Du verbringst deine Zeit womöglich damit, neu anzufangen, statt weiterzubauen.", ko: "자꾸 바꾸면 이미 공부한 것을 되풀이하게 됩니다. 앞으로 쌓아 가는 대신 처음으로 돌아가는 데 시간을 쓰게 되지요.", zh: "不断更换会让你重复已经学过的内容。你的时间可能都花在从头再来，而不是向前搭建。" },
    "Changing your methodology can be useful when there's a real reason. Changing constantly because progress doesn't feel fast enough can slow you down.": { de: "Die Methode zu wechseln kann sinnvoll sein, wenn es einen echten Grund gibt. Ständig zu wechseln, weil der Fortschritt sich nicht schnell genug anfühlt, kann dich bremsen.", ko: "분명한 이유가 있을 때 방법을 바꾸는 것은 도움이 됩니다. 발전이 더디게 느껴진다는 이유만으로 계속 바꾸면 오히려 느려집니다.", zh: "有真正的理由时，换方法是有用的。只因为觉得进步不够快就不停更换，反而会拖慢你。" },
    "Sometimes the fastest way forward is to stop restarting.": { de: "Manchmal ist der schnellste Weg nach vorn, mit dem Neuanfangen aufzuhören.", ko: "때로는 가장 빠른 길이 다시 시작하기를 멈추는 것입니다.", zh: "有时候，最快的前进方式就是停止重新开始。" },
    "10 · What is wasting time?": { de: "10 · Was ist Zeitverschwendung?", ko: "10 · 무엇이 시간 낭비일까요?", zh: "10 · 什么才是浪费时间？" },
    "If you want to progress as fast as realistically possible, know what actually wastes your time.": { de: "Wenn du so schnell vorankommen willst, wie es realistisch möglich ist, dann wisse, was dir wirklich Zeit raubt.", ko: "현실적으로 가능한 한 빨리 늘고 싶다면, 무엇이 정말로 시간을 잡아먹는지 알아야 합니다.", zh: "如果你想在现实范围内进步得尽可能快，就要知道什么才真正在消耗你的时间。" },
    "Constantly changing methodologies.": { de: "Ständig die Methode wechseln.", ko: "학습법을 계속 바꾸는 것.", zh: "不停地更换学习方法。" },
    "Rushing toward C1 before your foundations are strong.": { de: "Auf C1 zusteuern, bevor die Grundlagen stabil sind.", ko: "기초가 단단해지기 전에 C1으로 달려가는 것.", zh: "基础还不牢就急着冲向 C1。" },
    "Starting A1 again with every new teacher.": { de: "Mit jeder neuen Lehrkraft wieder bei A1 anfangen.", ko: "선생님이 바뀔 때마다 A1부터 다시 시작하는 것.", zh: "每换一位老师就从 A1 重新开始。" },
    "Abandoning something because you can't use it immediately.": { de: "Etwas aufgeben, weil du es nicht sofort benutzen kannst.", ko: "당장 쓸 수 없다는 이유로 포기하는 것.", zh: "因为不能立刻用上就放弃某样东西。" },
    "Memorizing without context.": { de: "Ohne Zusammenhang auswendig lernen.", ko: "맥락 없이 외우는 것.", zh: "脱离语境死记硬背。" },
    "Expecting yesterday's lesson to become automatic overnight.": { de: "Erwarten, dass die Lektion von gestern über Nacht automatisch wird.", ko: "어제 배운 것이 하룻밤 사이에 자동으로 나오리라 기대하는 것.", zh: "指望昨天学的内容一夜之间变成自动反应。" },
    "Taking endless lessons without practicing between them.": { de: "Endlos Unterricht nehmen, ohne zwischendurch zu üben.", ko: "수업만 끝없이 듣고 그 사이에 연습하지 않는 것.", zh: "课一节接一节地上，中间却不练习。" },
    "Learning takes time. Restarting takes time too.": { de: "Lernen braucht Zeit. Neu anfangen auch.", ko: "배우는 데는 시간이 걸립니다. 다시 시작하는 데도 마찬가지입니다.", zh: "学习需要时间，重新开始同样需要时间。" },
    "11 · How long does it actually take?": { de: "11 · Wie lange dauert es wirklich?", ko: "11 · 실제로 얼마나 걸릴까요?", zh: "11 · 到底需要多久？" },
    "There is no magic number of lessons.": { de: "Es gibt keine magische Stundenzahl.", ko: "마법 같은 수업 횟수는 없습니다.", zh: "没有一个神奇的课时数。" },
    "With consistent lessons + independent practice + work through my learning platform": { de: "Mit regelmäßigem Unterricht + eigenständigem Üben + Arbeit über meine Lernplattform", ko: "꾸준한 수업 + 스스로 하는 연습 + 제 학습 플랫폼에서의 학습을 더하면", zh: "在规律上课 + 自主练习 + 使用我的学习平台的前提下" },
    "2–3 months": { de: "2–3 Monate", ko: "2~3개월", zh: "2–3 个月" },
    "3–4 months": { de: "3–4 Monate", ko: "3~4개월", zh: "3–4 个月" },
    "4–6 months": { de: "4–6 Monate", ko: "4~6개월", zh: "4–6 个月" },
    "5–7 months": { de: "5–7 Monate", ko: "5~7개월", zh: "5–7 个月" },
    "6–9 months": { de: "6–9 Monate", ko: "6~9개월", zh: "6–9 个月" },
    "These are realistic guidelines, not promises. Your timeline depends on your native language, previous experience, exposure, study time and consistency.": { de: "Das sind realistische Anhaltspunkte, keine Versprechen. Dein Zeitrahmen hängt von deiner Muttersprache, deinen Vorerfahrungen, dem Sprachkontakt, deiner Lernzeit und deiner Beständigkeit ab.", ko: "이것은 현실적인 기준일 뿐 약속이 아닙니다. 걸리는 시간은 모국어, 이전 경험, 언어 노출, 공부 시간, 꾸준함에 따라 달라집니다.", zh: "这些是现实的参考，不是承诺。你需要的时间取决于你的母语、以往经验、语言接触、学习时间和坚持程度。" },
    "A1 → C1 is a journey, not a 3-month challenge.": { de: "A1 → C1 ist eine Reise, keine Drei-Monats-Herausforderung.", ko: "A1에서 C1까지는 여정이지, 3개월짜리 도전이 아닙니다.", zh: "从 A1 到 C1 是一段旅程，不是三个月的挑战。" },
    "Levels · A note on C1": { de: "Niveaus · Eine Anmerkung zu C1", ko: "레벨 · C1에 대한 한마디", zh: "等级 · 关于 C1 的说明" },
    "Studying the theory up to C1 is not the same as mastering the four skills.": { de: "Die Theorie bis C1 zu lernen ist nicht dasselbe, wie die vier Fertigkeiten zu beherrschen.", ko: "C1까지 이론을 공부하는 것과 네 가지 기능을 능숙하게 쓰는 것은 다릅니다.", zh: "把理论学到 C1，与真正掌握四项技能并不是一回事。" },
    "Many courses promise C1 as if it were fluency in everything. But covering all the theory of a level is not the same as owning it: you can study every rule up to C1 and still not be able to": { de: "Viele Kurse versprechen C1, als wäre es Beherrschung in allem. Aber die gesamte Theorie eines Niveaus durchzunehmen ist nicht dasselbe, wie es sich zu eigen zu machen: Du kannst jede Regel bis C1 lernen und trotzdem nicht", ko: "많은 과정이 C1을 모든 면의 유창함처럼 약속합니다. 하지만 한 레벨의 이론을 모두 다루는 것과 그것을 제 것으로 만드는 것은 다릅니다. C1까지 모든 규칙을 공부하고도 여전히 C1 수준으로", zh: "许多课程把 C1 说得好像样样都流利。但学完一个等级的全部理论，并不等于真正掌握它：你可以把到 C1 的每条规则都学过，却依然无法" },
    "produce": { de: "produzieren", ko: "산출하지", zh: "产出" },
    "at C1. Very often the opposite happens — a gap opens between what you can understand and what you can actually use.": { de: "auf C1-Niveau. Sehr oft passiert das Gegenteil — es entsteht eine Lücke zwischen dem, was du verstehen kannst, und dem, was du tatsächlich benutzen kannst.", ko: "못할 수 있습니다. 오히려 그 반대가 흔히 일어납니다 — 이해하는 것과 실제로 쓸 수 있는 것 사이에 간극이 벌어지지요.", zh: "出 C1 水平的内容。更常见的恰恰相反 —— 你能理解的和你真正能用的之间，会裂开一道差距。" },
    "What you understand": { de: "Was du verstehst", ko: "이해하는 것", zh: "你能理解的" },
    "Listening": { de: "Hören", ko: "듣기", zh: "听力" },
    "Reading": { de: "Lesen", ko: "읽기", zh: "阅读" },
    "Grows fastest. Exposure alone keeps feeding it, so it runs ahead of everything else.": { de: "Wächst am schnellsten. Schon der bloße Kontakt nährt es weiter, deshalb eilt es allem anderen voraus.", ko: "가장 빨리 자랍니다. 노출만으로도 계속 길러지기에 다른 영역보다 앞서 나갑니다.", zh: "成长最快。仅靠接触就能持续滋养它，所以它会跑在其他技能前面。" },
    "The gap": { de: "Die Lücke", ko: "간극", zh: "差距" },
    "What you can produce": { de: "Was du produzieren kannst", ko: "산출할 수 있는 것", zh: "你能产出的" },
    "Speaking": { de: "Sprechen", ko: "말하기", zh: "口语" },
    "Writing": { de: "Schreiben", ko: "쓰기", zh: "写作" },
    "Grows only with use, mistakes, correction and time. Rushing through levels widens the distance instead of closing it.": { de: "Wächst nur durch Gebrauch, Fehler, Korrektur und Zeit. Durch die Niveaus zu hetzen vergrößert den Abstand, statt ihn zu schließen.", ko: "쓰고, 틀리고, 고치고, 시간이 흘러야 자랍니다. 레벨을 서둘러 넘기면 간극은 좁아지는 대신 더 벌어집니다.", zh: "只有通过使用、犯错、纠正和时间才会成长。急着赶等级只会让差距变大，而不是缩小。" },
    "The goal isn't to reach C1 on paper. It's to close the gap between what you understand and what you can use.": { de: "Das Ziel ist nicht, C1 auf dem Papier zu erreichen. Es ist, die Lücke zwischen dem zu schließen, was du verstehst, und dem, was du benutzen kannst.", ko: "목표는 서류상의 C1이 아닙니다. 이해하는 것과 쓸 수 있는 것 사이의 간극을 좁히는 것입니다.", zh: "目标不是在纸面上达到 C1，而是缩小你能理解的和你能使用的之间的差距。" },
    "12 — 13 · My own journey": { de: "12 — 13 · Mein eigener Weg", ko: "12 — 13 · 저의 여정", zh: "12 — 13 · 我自己的历程" },
    "I've been speaking French for 6 years. Not 3 months. Not 30 lessons.": { de: "Ich spreche seit 6 Jahren Französisch. Nicht seit 3 Monaten. Nicht nach 30 Stunden.", ko: "저는 6년째 프랑스어를 해 왔습니다. 3개월이 아니라, 수업 30회가 아니라요.", zh: "我说法语已经 6 年了。不是 3 个月，也不是 30 节课。" },
    "Six years of exposure, practice, mistakes, repetition and real use. And yes: I love the language. That matters too, because enjoying a language makes you want to come back to it.": { de: "Sechs Jahre Sprachkontakt, Übung, Fehler, Wiederholung und echter Gebrauch. Und ja: Ich liebe diese Sprache. Auch das zählt, denn wenn man eine Sprache gern hat, kehrt man immer wieder zu ihr zurück.", ko: "6년간의 노출과 연습, 실수, 반복, 그리고 실제 사용. 그리고 네, 저는 이 언어를 사랑합니다. 그 점도 중요합니다. 좋아하는 언어에는 계속 돌아오게 되니까요.", zh: "六年的语言接触、练习、犯错、重复和真实使用。而且是的：我热爱这门语言。这一点也很重要，因为喜欢一门语言会让你愿意一再回到它身边。" },
    "My advice isn't just a teaching philosophy. It comes from learning multiple languages, trying different methods, making mistakes, finding what works — and staying with the process.": { de: "Mein Rat ist nicht bloß eine Unterrichtsphilosophie. Er kommt davon, mehrere Sprachen gelernt, verschiedene Methoden ausprobiert, Fehler gemacht, das Passende gefunden — und am Prozess festgehalten zu haben.", ko: "제 조언은 단순한 교육 철학이 아닙니다. 여러 언어를 배우고, 다양한 방법을 시도하고, 실수하고, 맞는 길을 찾고, 그 과정을 끝까지 지켜 온 데서 나온 것입니다.", zh: "我的建议不只是一种教学理念。它来自学习多门语言、尝试不同方法、犯错、找到有效的做法 —— 并且坚持走完这个过程。" },
    "Motivation can accelerate the journey. It can't eliminate the journey.": { de: "Motivation kann die Reise beschleunigen. Abschaffen kann sie sie nicht.", ko: "동기는 여정을 앞당길 수 있습니다. 여정을 없애지는 못합니다.", zh: "动力可以加快这段旅程，却无法取消这段旅程。" },
    "14 — 15 · There is no magic methodology": { de: "14 — 15 · Es gibt keine Wundermethode", ko: "14 — 15 · 마법 같은 학습법은 없습니다", zh: "14 — 15 · 没有神奇的方法" },
    "I didn't get here because I found a magical method.": { de: "Ich bin nicht hierhergekommen, weil ich eine Zaubermethode gefunden hätte.", ko: "저는 마법 같은 방법을 찾아서 여기까지 온 것이 아닙니다.", zh: "我走到今天，并不是因为找到了什么神奇的方法。" },
    "I got here because": { de: "Ich bin hierhergekommen, weil", ko: "여기까지 온 이유는", zh: "我走到今天，是因为" },
    "I stayed with the language. I kept learning. I kept using it. I kept making mistakes. I kept coming back.": { de: "ich bei der Sprache geblieben bin. Ich habe weitergelernt. Ich habe sie weiter benutzt. Ich habe weiter Fehler gemacht. Ich bin immer wieder zurückgekommen.", ko: "그 언어 곁에 계속 머물렀기 때문입니다. 계속 배웠고, 계속 썼고, 계속 틀렸고, 계속 돌아왔습니다.", zh: "我一直留在这门语言里。我持续学习，持续使用，持续犯错，也一次次回来。" },
    "So I don't simply offer lessons": { de: "Deshalb biete ich nicht einfach Unterricht an", ko: "그래서 저는 단순히 수업만 제공하지 않습니다", zh: "所以我不只是提供课程" },
    "I built a learning journey:": { de: "Ich habe einen Lernweg gebaut:", ko: "저는 학습 여정을 만들었습니다:", zh: "我搭建了一条学习之路：" },
    "structure, continuity, purpose, progress": { de: "Struktur, Kontinuität, Sinn, Fortschritt", ko: "구조, 지속성, 목적, 발전", zh: "结构、连续性、目标、进步" },
    ". My platform complements our lessons, outside the classroom.": { de: ". Meine Plattform ergänzt unseren Unterricht, außerhalb des Klassenraums.", ko: ". 제 플랫폼은 교실 밖에서 수업을 보완합니다.", zh: "。我的平台在课堂之外补充我们的课程。" },
    "Apply": { de: "Anwenden", ko: "적용하기", zh: "应用" },
    "Connect": { de: "Verknüpfen", ko: "연결하기", zh: "联系" },
    "16 · My role / Your role": { de: "16 · Meine Rolle / Deine Rolle", ko: "16 · 저의 역할 / 당신의 역할", zh: "16 · 我的角色 / 你的角色" },
    "My role": { de: "Meine Rolle", ko: "저의 역할", zh: "我的角色" },
    "Design the path": { de: "Den Weg entwerfen", ko: "길을 설계하기", zh: "设计路径" },
    "Explain": { de: "Erklären", ko: "설명하기", zh: "讲解" },
    "Guide": { de: "Begleiten", ko: "이끌기", zh: "引导" },
    "Correct": { de: "Korrigieren", ko: "고쳐 주기", zh: "纠正" },
    "Challenge": { de: "Herausfordern", ko: "도전 과제 주기", zh: "提出挑战" },
    "Connect concepts": { de: "Konzepte verknüpfen", ko: "개념 연결하기", zh: "串联概念" },
    "Track progress": { de: "Fortschritt verfolgen", ko: "진전 살피기", zh: "追踪进度" },
    "Your role": { de: "Deine Rolle", ko: "당신의 역할", zh: "你的角色" },
    "Make mistakes": { de: "Fehler machen", ko: "실수하기", zh: "犯错" },
    "Use the language": { de: "Die Sprache benutzen", ko: "언어를 사용하기", zh: "使用这门语言" },
    "Stay consistent": { de: "Dranbleiben", ko: "꾸준히 하기", zh: "保持规律" },
    "Give yourself time": { de: "Dir Zeit geben", ko: "스스로에게 시간 주기", zh: "给自己时间" },
    "I can guide your learning. I can't do the learning for you.": { de: "Ich kann dein Lernen begleiten. Lernen kann ich es nicht für dich.", ko: "저는 당신의 학습을 이끌 수 있습니다. 대신 배워 줄 수는 없습니다.", zh: "我可以引导你的学习，却无法代替你学习。" },
    "17 — 18 · My philosophy": { de: "17 — 18 · Meine Philosophie", ko: "17 — 18 · 저의 철학", zh: "17 — 18 · 我的理念" },
    "You are not memorizing a language. You are building one.": { de: "Du lernst eine Sprache nicht auswendig. Du baust sie auf.", ko: "언어는 외우는 것이 아니라 쌓아 가는 것입니다.", zh: "你不是在背一门语言，你是在建造一门语言。" },
    "You don't need to learn slowly. You need to learn intentionally. Take advantage of your motivation, practice consistently, use your time outside the classroom, trust the process, build on what you already know.": { de: "Du musst nicht langsam lernen. Du musst bewusst lernen. Nutze deine Motivation, übe regelmäßig, nutze deine Zeit außerhalb des Unterrichts, vertraue dem Prozess, bau auf dem auf, was du schon kannst.", ko: "느리게 배울 필요는 없습니다. 의식적으로 배워야 합니다. 동기를 활용하고, 꾸준히 연습하고, 교실 밖 시간을 쓰고, 과정을 믿고, 이미 아는 것 위에 쌓아 가세요.", zh: "你不需要学得慢，你需要学得有意识。善用你的动力，规律练习，利用课堂之外的时间，相信这个过程，在你已有的基础上继续搭建。" },
    "The goal isn't to spend more time learning — it's to make the time you spend learning count.": { de: "Das Ziel ist nicht, mehr Zeit mit Lernen zu verbringen — sondern dafür zu sorgen, dass die Zeit, die du mit Lernen verbringst, zählt.", ko: "목표는 공부에 더 많은 시간을 쓰는 것이 아니라, 쓰는 시간이 의미 있게 되도록 하는 것입니다.", zh: "目标不是花更多时间学习 —— 而是让你花在学习上的时间真正算数。" },
    "19 · Final": { de: "19 · Zum Schluss", ko: "19 · 마무리", zh: "19 · 最后" },
    "I built a learning journey, not a lesson.": { de: "Ich habe einen Lernweg gebaut, keine Unterrichtsstunde.", ko: "저는 수업 한 시간이 아니라 학습 여정을 만들었습니다.", zh: "我建的是一条学习之路，而不是一节课。" },
    "· ↑ ↓ to move": { de: "· ↑ ↓ zum Blättern", ko: "· ↑ ↓ 로 이동", zh: "· ↑ ↓ 翻页" },
    "Slides": { de: "Folien", ko: "슬라이드", zh: "幻灯片" }
  };

  var originals = new WeakMap();    // nœud -> texte original
  var attrOriginals = new WeakMap();// élément -> {attr: texte original}
  var lang = 'es';
  var busy = false;
  var observer = null;

  try {
    var saved = localStorage.getItem(STORE);
    if (saved && LANGS.some(function (l) { return l.code === saved; })) lang = saved;
  } catch (e) { /* localStorage bloqué : on garde l'espagnol */ }

  function entryFor(key) {
    var e = DICT[key];
    if (!e) return null;
    var v = e[lang];
    return (typeof v === 'string' && v.length) ? v : null;
  }

  /* ---------- nœuds de texte ---------- */
  function translateTextNodes(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentNode;
        if (!p) return NodeFilter.FILTER_REJECT;
        var tag = p.nodeName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'OPTION') {
          return NodeFilter.FILTER_REJECT;
        }
        if (p.closest && p.closest('[data-i18n-skip]')) return NodeFilter.FILTER_REJECT;
        return node.nodeValue && node.nodeValue.trim()
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var node;
    while ((node = walker.nextNode())) {
      var raw = node.nodeValue;
      var key = originals.has(node) ? originals.get(node) : raw.trim();
      var target = entryFor(key);
      if (target === null) {
        if (originals.has(node) && raw.trim() !== key) {
          // retour à la langue d'origine
          node.nodeValue = raw.replace(raw.trim(), key);
        }
        continue;
      }
      if (raw.trim() === target) continue;
      if (!originals.has(node)) originals.set(node, raw.trim());
      node.nodeValue = raw.replace(raw.trim(), target);
    }
  }

  /* ---------- attributs (placeholder, title, aria-label) ---------- */
  var ATTRS = ['placeholder', 'title', 'aria-label'];
  function translateAttributes(root) {
    var els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[title],[aria-label]') : [];
    Array.prototype.forEach.call(els, function (el) {
      var store = attrOriginals.get(el) || {};
      ATTRS.forEach(function (a) {
        if (!el.hasAttribute(a)) return;
        var cur = el.getAttribute(a);
        var key = Object.prototype.hasOwnProperty.call(store, a) ? store[a] : cur;
        var target = entryFor(key);
        if (target === null) {
          if (Object.prototype.hasOwnProperty.call(store, a) && cur !== key) el.setAttribute(a, key);
          return;
        }
        if (cur === target) return;
        store[a] = key;
        el.setAttribute(a, target);
      });
      attrOriginals.set(el, store);
    });
  }

  function apply() {
    if (!document.body) return;
    busy = true;
    try {
      translateTextNodes(document.body);
      translateAttributes(document.body);
      document.documentElement.setAttribute('lang', lang);
      updateSwitch();
    } finally {
      busy = false;
    }
  }

  var pending = null;
  function scheduleApply() {
    if (pending) return;
    pending = setTimeout(function () { pending = null; apply(); }, 40);
  }

  function startObserver() {
    if (observer || !window.MutationObserver || !document.body) return;
    observer = new MutationObserver(function (records) {
      if (busy) return;
      for (var i = 0; i < records.length; i++) {
        if (records[i].addedNodes && records[i].addedNodes.length) { scheduleApply(); return; }
        if (records[i].type === 'characterData') { scheduleApply(); return; }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  /* ---------- le bouton en haut à droite ---------- */
  var box = null;
  function buildSwitch() {
    if (box || !document.body) return;

    var css = document.createElement('style');
    css.textContent =
      '.i18n-switch{position:fixed;top:12px;right:12px;z-index:2147483000;display:flex;gap:2px;' +
      'padding:3px;border-radius:999px;background:rgba(255,255,255,.94);' +
      'border:1px solid rgba(0,0,0,.12);box-shadow:0 2px 10px rgba(57,59,102,.18);' +
      'font-family:Poppins,system-ui,sans-serif;' +
      'backdrop-filter:saturate(160%) blur(6px);-webkit-backdrop-filter:saturate(160%) blur(6px)}' +
      '.i18n-switch .i18n-globe{display:grid;place-items:center;width:26px;height:26px;' +
      'font-size:.875rem;line-height:1;opacity:.75;user-select:none}' +
      '.i18n-switch button{border:none;background:transparent;color:#393B66;cursor:pointer;' +
      'font:600 .6875rem/1 Poppins,system-ui,sans-serif;' +
      'letter-spacing:.04em;padding:7px 9px;border-radius:999px;transition:background .15s ease,color .15s ease}' +
      '.i18n-switch button:hover{background:rgba(55,142,246,.14);color:#393B66}' +
      '.i18n-switch button[aria-pressed="true"]{background:#393B66;color:#fff}' +
      '.i18n-switch button:focus-visible{outline:2px solid #378EF6;outline-offset:2px}' +
      '@media (prefers-color-scheme:dark){' +
      '.i18n-switch{background:rgba(42,44,80,.94);border-color:rgba(255,255,255,.18);' +
      'box-shadow:0 2px 10px rgba(0,0,0,.5)}' +
      '.i18n-switch button{color:#F4F6FF}' +
      '.i18n-switch button:hover{background:rgba(125,182,250,.18);color:#7DB6FA}' +
      '.i18n-switch button[aria-pressed="true"]{background:#378EF6;color:#fff}}' +
      '@media (max-width:560px){.i18n-switch{top:auto;bottom:10px;right:10px}' +
      '.i18n-switch button{padding:6px 7px;font-size:.6875rem}' +
      '.i18n-switch .i18n-globe{width:22px;height:22px;font-size:.8125rem}}' +
      '@media print{.i18n-switch{display:none}}' +
      /* reste visible au-dessus du portail d'accès des activités */
      'html:not(.site-gate-unlocked) body > #i18n-switch#i18n-switch{display:flex!important}';
    document.head.appendChild(css);

    box = document.createElement('div');
    box.className = 'i18n-switch';
    box.id = 'i18n-switch';
    box.setAttribute('data-i18n-skip', '');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Idioma / Language / Langue');

    var globe = document.createElement('span');
    globe.className = 'i18n-globe';
    globe.textContent = '🌐';
    globe.setAttribute('aria-hidden', 'true');
    box.appendChild(globe);

    LANGS.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = l.label;
      b.title = l.name;
      b.setAttribute('data-lang', l.code);
      b.addEventListener('click', function () { setLang(l.code); });
      box.appendChild(b);
    });

    document.body.appendChild(box);
    updateSwitch();
  }

  function updateSwitch() {
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
  }

  /* Les leçons venues des artifacts portent leur propre moteur de traduction
     (window.__appliquer, dictionnaire window.__I18N_DATA) : il ne connaît que
     son sélecteur à lui. Sans ce pont, le sélecteur 🌐 ne traduisait que le
     décor et le corps de la leçon restait en français. */
  function pontArtifact() {
    if (typeof window.__appliquer !== 'function') return;
    try { if (window.__langue && window.__langue() === lang) return; } catch (e) { /* on applique quand même */ }
    try { window.__appliquer(lang); } catch (e) { return; }
    try { localStorage.setItem('kl_langue', lang); } catch (e) { /* ignore */ }
  }

  function setLang(code) {
    if (!LANGS.some(function (l) { return l.code === code; })) return;
    lang = code;
    try { localStorage.setItem(STORE, code); } catch (e) { /* ignore */ }
    apply();
    pontArtifact();
  }

  /* ---------- API ---------- */
  var I18N = {
    add: function (entries) {
      if (!entries) return I18N;
      Object.keys(entries).forEach(function (k) {
        var v = entries[k];
        if (!v) return;
        /* on fusionne au lieu d'écraser : une page déclare es/en/fr, le
           dictionnaire MAS ajoute de/ko/zh, et l'ordre d'arrivée n'importe pas */
        var d = DICT[k] || (DICT[k] = {});
        CODES.forEach(function (c) {
          if (typeof v[c] === 'string' && v[c].length) d[c] = v[c];
        });
        /* beaucoup de pages sont écrites en anglais : sans traduction anglaise
           déclarée, l'anglais reste le texte d'origine */
        if (typeof d.en !== 'string' || !d.en.length) d.en = k;
      });
      if (document.body) scheduleApply();
      return I18N;
    },
    set: setLang,
    get: function () { return lang; },
    refresh: apply
  };
  window.I18N = I18N;

  I18N.add(BASE);
  I18N.add(MAS);

  function boot() {
    buildSwitch();
    apply();
    pontArtifact();
    startObserver();
    /* le moteur de la leçon se met en route après nous sur certaines pages */
    window.addEventListener('load', pontArtifact);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
