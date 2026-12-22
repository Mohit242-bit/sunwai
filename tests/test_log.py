"""Try to cheat the diary in every way we could think of."""
import copy, os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "engine"))
from log import Log, first_broken, seal

def test_diary():
    with tempfile.TemporaryDirectory() as t:
        d = Log(t + "/x/diary.jsonl")
        for i in range(6): d.add("judge", "judge", "Moved on the list", dict(case=f"CC {i}/2026"))
        e = d.entries(); assert first_broken(e) is None and len(e) == 6
        x = copy.deepcopy(e); x[2]["detail"]["case"] = "CC 9/2026"; assert first_broken(x) == 3                      # one word changed
        x[2]["seal"] = seal(x[2]); assert first_broken(x) == 4                                                        # changed and sealed again: the next one breaks
        x = copy.deepcopy(e); del x[1]; assert first_broken(x) == 2                                                   # an entry removed
        x = copy.deepcopy(e); x[3], x[4] = x[4], x[3]; assert first_broken(x) == 4                                    # two entries swapped
        x = copy.deepcopy(e); x[0]["when"] = "2020-01-01T00:00:00"; assert first_broken(x) == 1                       # a date changed
        # cutting off the end cannot be seen from the inside: that is why the last seal is printed on the paper list
        assert first_broken(e[:4]) is None and e[3]["seal"] != e[5]["seal"]
    print("the diary catches every change")

if __name__ == "__main__": test_diary()
