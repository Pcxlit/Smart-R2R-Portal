"""Fixed vocabularies: fault categories, guide difficulty levels, brands,
and parts-sourcing links. Used to tag guides, match shops to a fault,
and score reparability."""

import re
from typing import Optional

# id -> (label, keywords). Keywords are matched as whole words / phrases.
FAULT_CATEGORIES: dict[str, tuple[str, list[str]]] = {
    "battery": ("Battery", ["battery", "swollen", "bulging", "drains", "drain", "hold charge", "battery life"]),
    "screen": ("Screen / display", ["screen", "display", "lcd", "panel", "flicker", "flickering",
                                    "backlight", "dead pixel", "cracked screen", "lines on screen", "digitizer"]),
    "keyboard": ("Keyboard", ["keyboard", "key", "keys", "keycap", "typing"]),
    "hinge": ("Hinge / lid", ["hinge", "hinges", "lid", "wobbly screen", "loose screen"]),
    "charging_port": ("Charging port / DC jack", ["charging port", "dc jack", "power jack", "not charging",
                                                  "won't charge", "wont charge", "charger", "usb-c port", "magsafe"]),
    "cooling": ("Fan / overheating", ["fan", "overheat", "overheating", "hot", "thermal", "thermal paste",
                                      "heatsink", "heat sink", "loud noise", "noisy"]),
    "storage": ("Storage (SSD / HDD)", ["ssd", "hdd", "hard drive", "hard disk", "storage", "nvme", "m.2"]),
    "memory": ("RAM / memory", ["ram", "memory", "dimm", "sodimm"]),
    "trackpad": ("Trackpad", ["trackpad", "touchpad", "touch pad", "clickpad"]),
    "motherboard": ("Motherboard / no power", ["motherboard", "logic board", "mainboard", "no power",
                                               "won't turn on", "wont turn on", "dead", "not booting",
                                               "doesn't turn on", "does not turn on"]),
    "speaker": ("Speakers / audio", ["speaker", "speakers", "audio", "sound", "headphone jack"]),
    "wifi": ("Wi-Fi / wireless", ["wifi", "wi-fi", "wireless", "wlan", "airport card", "bluetooth", "antenna"]),
    "liquid_damage": ("Liquid damage", ["liquid", "water", "spill", "spilled", "spilt", "coffee", "tea", "wet"]),
    "general": ("General diagnosis / disassembly", ["disassembly", "teardown", "diagnose", "diagnosis",
                                                    "bottom case", "lower case", "case"]),
}

_PATTERNS = {
    fault: [re.compile(r"(?<![\w-])" + re.escape(k) + r"(?![\w-])") for k in kws]
    for fault, (_, kws) in FAULT_CATEGORIES.items()
}


def fault_label(fault: str) -> str:
    return FAULT_CATEGORIES.get(fault, (fault, []))[0]


def detect_fault(text: str) -> Optional[str]:
    """Best-matching fault category for free text, or None if nothing matches.
    Longer keyword matches count more ("charging port" beats "port")."""
    text = (text or "").lower()
    best, best_score = None, 0
    for fault, patterns in _PATTERNS.items():
        score = sum(len(p.pattern) for p in patterns if p.search(text))
        if score > best_score:
            best, best_score = fault, score
    return best


# iFixit difficulty labels -> ease (1.0 = easiest)
DIFFICULTY_EASE = {
    "very easy": 1.0,
    "easy": 0.8,
    "moderate": 0.6,
    "difficult": 0.3,
    "very difficult": 0.1,
}

# Words in a device category that identify the brand.
_BRAND_HINTS = [
    ("apple", "Apple"), ("macbook", "Apple"), ("mac", "Apple"), ("imac", "Apple"),
    ("lenovo", "Lenovo"), ("thinkpad", "Lenovo"), ("ideapad", "Lenovo"), ("yoga", "Lenovo"),
    ("dell", "Dell"), ("xps", "Dell"), ("latitude", "Dell"), ("inspiron", "Dell"), ("alienware", "Dell"),
    ("hp", "HP"), ("hewlett", "HP"), ("pavilion", "HP"), ("elitebook", "HP"), ("envy", "HP"),
    ("spectre", "HP"), ("probook", "HP"), ("omen", "HP"),
    ("asus", "Asus"), ("zenbook", "Asus"), ("vivobook", "Asus"), ("rog", "Asus"), ("zephyrus", "Asus"),
    ("acer", "Acer"), ("aspire", "Acer"), ("predator", "Acer"), ("swift", "Acer"),
    ("microsoft", "Microsoft"), ("surface", "Microsoft"),
    ("samsung", "Samsung"), ("toshiba", "Toshiba"), ("sony", "Sony"), ("vaio", "Sony"),
    ("msi", "MSI"), ("razer", "Razer"), ("framework", "Framework"), ("google", "Google"),
    ("chromebook", "Chromebook"),
]


def detect_brand(text: str) -> str:
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    for hint, brand in _BRAND_HINTS:
        if hint in words:
            return brand
    return words[0].capitalize() if words else "Other"


# Official parts / self-repair / support pages by brand, shown in the
# Parts & documentation hub. Check these links before the pilot: vendors
# move their support pages around.
SOURCING_LINKS = [
    {"brand": "Any", "name": "India Right to Repair Portal", "url": "https://righttorepairindia.gov.in"},
    {"brand": "Any", "name": "iFixit parts & tools store", "url": "https://www.ifixit.com/Parts"},
    {"brand": "Apple", "name": "Apple Self Service Repair", "url": "https://support.apple.com/self-service-repair"},
    {"brand": "Lenovo", "name": "Lenovo PC Support (parts lookup by serial)", "url": "https://pcsupport.lenovo.com"},
    {"brand": "Dell", "name": "Dell Support (manuals & parts)", "url": "https://www.dell.com/support"},
    {"brand": "HP", "name": "HP PartSurfer", "url": "https://partsurfer.hp.com"},
    {"brand": "Microsoft", "name": "Surface service & repair", "url": "https://support.microsoft.com/surface"},
    {"brand": "Asus", "name": "ASUS Support", "url": "https://www.asus.com/support/"},
    {"brand": "Acer", "name": "Acer Support", "url": "https://www.acer.com/support"},
]
