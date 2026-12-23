"""The date, age and case-number reader, on every planted line and on tricky ones."""
import json, os, sys
from datetime import date
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "engine"))
import proof
D = date

def test_tricky_lines():
    first = lambda t, us=False: [d for d, _, _ in proof.dates(t, us)]
    assert first("lodged in this jail since 12.03.2024 and") == [D(2024, 3, 12)]
    assert first("since १२ मार्च २०२४ से") == [D(2024, 3, 12)] and first("दिनांक १२.०३.२०२४ से") == [D(2024, 3, 12)]
    assert first("09/08/2025", True) == [D(2025, 9, 8)] and first("09/08/2025") == [D(2025, 8, 9)]
    assert first("on Friday, January 8, 2027.") == [D(2027, 1, 8)] and first("14th August, 2026") == [D(2026, 8, 14)]
    assert first("31.02.2026 is not a day") == [] and first("Rs. 12.50 and 3.4 km") == []
    assert proof.dates("I met him on 19.12.2026 and he is still inside")[0][2] is True
    assert proof.dates("in jail since 19.12.2026")[0][2] is False
    assert proof.age("was 66 when he first came; he is now 84") == 84 and proof.age("Rs. 85 on 01.01.1970, room no. 72") is None
    assert proof.age("is 88 and entered hospice on December 20, 2026") == 88 and proof.age("a wall 72 metres long") is None
    assert proof.span_days("and lasts fourteen days.") == 14 and proof.span_days("for 2 weeks") == 14
    assert proof.case_numbers("after Second Appeal 44 of 2015 is decided") == ["44/2015"] == proof.case_numbers("judgment dated 06.05.2025 in Second Appeal 44 of 2015")
    assert proof.case_numbers("decides Brandt v. ClearWater Utilities, No. 25-1187.") == ["25-1187"]
    assert proof.case_numbers("इस मामले की सुनवाई NI 288/2023 के निर्णय के बाद") == ["288/2023"]

def test_planted_dates():
    wrong = []
    for cid, a in json.load(open(os.path.join(ROOT, "court", "answers.json"))).items():
        for f in a["facts"]:
            if not f["date"]: continue
            got = [d.isoformat() for d, _, _ in proof.dates(f["line"], cid.startswith("US"))]
            if got and f["date"] not in got: wrong.append((cid, f["label"], f["date"], got))
    assert not wrong, wrong

if __name__ == "__main__":
    test_tricky_lines(); test_planted_dates(); print("dates, ages and case numbers: all correct")

# the three plain rules that correct the AI
from proof import plain_rules
assert plain_rules("has_come", "The other side was served by electronic filing.") and not plain_rules("has_come", "Summons to witness no. 4 has come back served.")
assert plain_rules("let_out", "5. सह-अभियुक्त पप्पू को 12.10.2026 को ही छोड़ दिया गया था।") and plain_rules("let_out", "co-accused Ramesh was released on 02.03.2026") and not plain_rules("in_jail", "The applicant and co-accused were arrested on 02.03.2026.")
assert plain_rules("no_police_report", "थाने से केस डायरी प्राप्त हुई, शामिल पत्रावली की गई।") and not plain_rules("no_police_report", "आरोप पत्र अभी तक पेश नहीं हुआ है।") and not plain_rules("no_police_report", "The charge sheet is still awaited.")
print("plain rules: all correct")
assert plain_rules("has_come", "3. Exhibit C is a true copy of a letter I received on April 21, 2025.") and plain_rules("has_come", "CERTIFICATE of service by the government.") and not plain_rules("has_come", "Birth certificate received from the county clerk.")
