"""Counts, without names or single people, how long people are held before trial in New York City's jails today.
Run: python3 count_new_york.py   Asks NYC Open Data (Department of Correction, Daily Inmates In Custody) for totals only and prints them. results/newyork.json keeps the count of 27 December 2026."""
import json
from datetime import date
from urllib.parse import urlencode
from urllib.request import urlopen

def count(more=""):
    return int(json.load(urlopen("https://data.cityofnewyork.us/resource/7479-ugqb.json?" + urlencode({"$select": "count(*)", "$where": "inmate_status_code='DE'" + more}), timeout=30))[0]["count"])

today = date.today(); print(today, "held before trial:", count())
for years in range(1, 6): print(f"  for more than {years} years:", count(f" and admitted_dt < '{today.year - years}-{today:%m-%d}T00:00:00'"))
