"""The first net: a plain word search, the kind anyone could write in an hour. It costs nothing and misses nothing that is said in the usual words,
but it also stops at every line that only sounds like it. So it never decides anything: it only suggests lines, and the Challenger has to agree.
The tests also score this word search alone, to show what the AI adds.
The lists were written from the 15 definitions and the practice files only, before the test files were scored."""
import re

WORDS = {
    "in_jail": r"\bjail|prison|custody|detain|detention|arrested|behind bars|still inside|lodged|incarcerat|जेल|हिरासत|अभिरक्षा|गिरफ्तार|अंदर ही",
    "let_out": r"\breleased\b|let off|let out|went home|set free|रिहा|छोड़ दिया",
    "bail_given": r"bail (?:is )?(?:allowed|granted|given)|release warrant|bail bonds accepted|जमानत (?:मंजूर|स्वीकार)",
    "no_police_report": r"(?:charge ?sheet|police report|final report).*(?:not|pending|awaited)|आरोप पत्र.*नहीं",
    "not_come": r"not (?:yet )?(?:been )?(?:received|arrived|sent|served|filed|produced|come|appeared|given)|awaited|unserved|absent|अनुपस्थित|प्राप्त नहीं|नहीं आय|नहीं लौट",
    "has_come": r"\breceived\b|come back served|ready|issued its opinion|प्राप्त|तामील",
    "cannot_undo": r"evict|demolish|pulled down|auction|vacate|deport|depart|surgery|operation|examination starts|बेदखल|नीलाम|तोड़|परीक्षा|ऑपरेशन",
    "ended": r"withdrawn|settled|cancelled|taken back|compromise|वापस ले|समझौता|राजीनामा",
    "violence": r"\bbeat|\bhit\b|assault|threat|attacked|\bhurt\b|मारपीट|धमकी|पीटा",
    "child_waiting": r"\bchild|\bson\b|daughter|school|बच्च|बेटी|बेटा|स्कूल",
    "ill_or_old": r"\bill\b|sick|cancer|years old|\baged\b|बीमार|वर्ष की आयु|बुजुर्ग",
    "temporary_order": r"\bstay\b|status quo|injunction|restrain|interim|temporary|until the next date|स्थगन|यथास्थिति|अंतरिम",
    "waits_for_case": r"staying this case|until the (?:decision|appeal|ruling|court)|after the decision|should wait for|निर्णय के बाद|निर्णय तक",
    "arguments_done": r"reserved|arguments (?:heard|finished|closed)|under submission|बहस पूरी|बहस सुनी",
    "talks_to_ai": r"\bAI\b|computer|machine|algorithm|कंप्यूटर|मशीन",
}


def search(lines):
    """-> [(line number, label)] for every line that holds one of the words"""
    return [(x.n, label) for x in lines for label, words in WORDS.items() if re.search(words, x.text, re.I)]
