"""Describe apparent geometry and reported phenomena separately, without guessing causes."""
import re
import unicodedata


def terms(pattern):
    return re.compile(r"\b(?:" + pattern + r")\b")


# Only match complete words, including the listed German compounds and inflections.
ENDING = r"(?:e[nmrs]?)?"
GEOMETRY = {
    "Circle": (r"circles?|circular|round", r"kreis|(?:kreisrund|kreisförmig|rund)" + ENDING),
    "Sphere": (r"spheres?|spherical|orbs?|globes?|balls?", r"(?:licht)?kugeln?|kugelförmig" + ENDING),
    "Disc": (r"dis[ck]s?|saucers?", r"scheiben?|untertassen?|(?:scheiben|untertassen)förmig" + ENDING),
    "Oval": (r"ovals?|ellipses?|elliptical|egg shaped", r"(?:oval|ovalförmig|ellipsenförmig)" + ENDING),
    "Triangle": (r"triangles?|triangular", r"dreieck[es]?|(?:dreieckig|dreiecks?förmig)" + ENDING),
    "Cone": (r"cones?|conical", r"kegel|kegelförmig" + ENDING),
    "Cigar": (r"cigars?|cylinders?|cylindrical|tube shaped",
              r"zigarren?|zylinder|(?:zigarrenförmig|zylinderförmig|zylindrisch)" + ENDING),
    "Rectangle": (r"rectangles?|rectangular|squares?", r"rechteck|quadrat|(?:rechteckig|quadratisch)" + ENDING),
    "Diamond": (r"diamonds?|rhombus", r"raute|rautenförmig" + ENDING),
    "Irregular": (r"irregular(?:ly)? (?:shapes?|shaped|outline|form)",
                  r"unförmig" + ENDING + r"|unregelmässig" + ENDING + r" (?:form|gestalt|geformt" + ENDING + ")"),
}
PHENOMENA = {
    "Light": (r"lights?(?! (?:blue|grey|gray|green|brown|pink|red|yellow|orange)\b)|glow(?:ed|s|ing)?|luminous",
              r"licht(?:s|er|ern|punkte?n?|kugeln?|strahl|strahlen|kegel|blitze?|erscheinung(?:en)?|erkette|spur)?"
              r"|(?:blink|positions|lauf)licht(?:er|ern)?|leucht(?:en|et|eten?|end" + ENDING + r"|punkte?n?)|geleuchtet"),
    "Formation": (r"formations?|(?:lights|objects) (?:in|forming) a (?:v|line|row)\b",
                  r"(?:dreiecks?|v |flug|linien|lichter)?formation(?:en)?|lichterkette"),
    "Fireball": (r"fire ?balls?|balls? of fire", r"feuer(?:bälle|ball|kugeln?)(?:artig" + ENDING + r")?"),
    "Flash": (r"flash(?:es|ing|ed)?|blink(?:s|ed|ing)?(?! of an eye)|strob(?:e|ing)",
              r"(?:licht)?blitze?|blink(?:en|t|ten?|end" + ENDING + r"|licht(?:er)?)|aufleucht(?:en|eten?)"),
    "Trail": (r"trails?|contrails?|tails?|streaks? of (?:light|smoke)",
              r"schweife?|(?:leucht|rauch|licht)spur(?:en)?|kondensstreifen"),
    "Hovering": (r"hover(?:s|ing|ed)?", r"schweb(?:en|t|ten?|end" + ENDING + r")|geschwebt"),
    "Sound": (r"sounds?|noises?|humming|buzzing|rumbling|bangs?|roar(?:ing)?",
              r"geräusch(?:e|en|es)?|brummen|knall|dröhnen|summen|zischen"),
}
RULES = {
    lang: [(tag, terms(pair[i])) for tag, pair in {**GEOMETRY, **PHENOMENA}.items()]
    for i, lang in enumerate(("en", "de"))
}

# Negation is local to a clause. German accounts often put "nicht" after the noun.
CLAUSE = re.compile(r"[,.;:!?]|\b(?:but|however|aber|sondern|jedoch)\b")
NEGATIVE = terms(r"no|not|never|neither|nor|without|nothing|couldn't|didn't|wasn't|weren't"
                 r"|kein(?:e[nmrs]?|erlei)?|ohne|nicht|weder")
DENIED = re.compile(r"^(?:\w+ ){0,4}(?:nicht (?:wahr\w*|hör\w*|zu hören|zu sehen|sichtbar|erkennbar)"
                    r"|not (?:be )?(?:heard|seen|visible|audible|observed))\b")


def geometry(tag, before, after):
    """An arrangement, trajectory or comparison for scale need not describe a body."""
    if (re.match(r"(?:shaped? )?(?:formations?|pattern|arrangement|of (?:\w+ ){0,2}(?:lights|objects|stars))\b", after)
            or re.search(r"\b(?:form(?:ed|ing)?|arranged in|bildeten|bilden) (?:\w+ ){0,3}$", before)
            or re.match(r"(?:angeordnet\w*|bildeten|ergaben)\b", after)):
        return "Formation"
    if re.search(r"\b(?:in (?:a|the|einem|einer)|im|in form eines|in the shape of a) (?:\w+ ){0,2}$", before):
        if (re.search(r"\b(?:lights|objects|stars|lichter|lichtpunkte|objekte)\b", before)
                and not re.match(r"(?:shaped? )?(?:object|craft|flugobjekt|flugkörper)\b", after)):
            return "Formation"
        if tag == "Circle" and not before.endswith("shape of a "):
            return None
    # An outline attributed only to a glow does not establish an object's geometry.
    if (re.match(r"(?:shaped? )?(?:lights?|glow|licht(?:er|punkte?)?)\b", after)
            or re.search(r"\b(?:light in the shape of a|licht in form eines) $", before)):
        return None
    if re.match(r"(?:path|movement|motion|flight|orbit|bahn\w*|flugbahn\w*|bewegung\w*)\b", after):
        return None
    if tag == "Sphere" and (re.search(r"\b(?:tennis|golf|rugby|beach|fire|size of a) $", before)
                            or after.startswith("of fire")):
        return None
    if tag == "Circle" and (re.match(r"(?:the|um|and round|corners?|edges?|ecken|kanten|\d+)\b", after)
                            or re.search(r"\b(?:going|went|flew|moved|moving|flying|spinning|in|semi) $", before)):
        return None
    if tag == "Cone" and (after.startswith("of light") or "beam" in before):
        return None
    return tag


def classify(text, language="en", nocturnal_light=False):
    """Return one shape and ordered, independent tags. NL supplies explicit light evidence."""
    text = unicodedata.normalize("NFC", text).casefold()
    text = re.sub(r"\b(?:non[- ](?:flashing|blinking)|geräusch- und geruchlos\w*)\b", " ", text)
    text = re.sub(r"[‐‑–—\-\"“”„]+", " ", text.replace("’", "'"))
    shapes, phenomena = set(), {"Light"} if nocturnal_light else set()
    for part in CLAUSE.split(" ".join(text.split())):
        for tag, pattern in RULES[language]:
            for match in pattern.finditer(part):
                before = part[:match.start()]
                after = part[match.end():].lstrip()
                if NEGATIVE.search(" ".join(before.split()[-5:])) or DENIED.search(after):
                    continue
                if before.endswith(("non ", "speed of ")) or (tag == "Sound" and before.endswith("noch ")):
                    continue
                feature = geometry(tag, before, after) if tag in GEOMETRY else tag
                if feature in GEOMETRY:
                    shapes.add(feature)
                elif feature:
                    phenomena.add(feature)
    if len(shapes) > 1:
        shapes.discard("Circle")  # "round disc", "round ball", etc.
    return (next(iter(shapes)) if len(shapes) == 1 else "Unknown",
            [tag for tag in PHENOMENA if tag in phenomena])
