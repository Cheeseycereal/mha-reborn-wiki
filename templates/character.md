---
# NEW CHARACTER. Every field except `name` is optional. Delete lines you do not know; never guess.
# File name = permanent id. Do not rename it once other records point at it.
name: {{title}}
# nameJa: ""            # only when the spelling is confirmed
# nameReading: ""       # romanized reading, only when confirmed
# nicknames: []
# aliases: []
# generation: reborn    # original | reborn | future
# roles: [hero-student] # hero-student, support-student, pro-hero, faculty, civilian, antagonist…
# birthday: "MM-DD"     # no year unless the story establishes one
# pronouns: ""
# nationality: ""
# narrativeRole: ""
# unconfirmed: []       # field names to show with an "unconfirmed" tag
summary: ""
# Eras are additive. Never overwrite an old era; add a new one. Exactly one era is `current: true`.
eras:
  - id: current
    type: reborn        # childhood | student | original-series | early-career | reborn | future | other
    label: Current
    current: true
    # heroName: ""
    # occupation: []
    # affiliations:
    #   - { ref: "agency:some-agency", role: "" }
    # education:
    #   academy: ua-high-school
    #   department: hero-course
    #   class: some-class-id          # puts the character on that class roster
    #   studentNumber: 1
    # quirks: [some-quirk-id]
    # status: active    # active | retired | deceased | missing | unknown
# canon:
#   classification: story-canon
#   episode: S3E17
# sources:
#   - { source: src-some-source, lines: ["1204-1260"], episode: S3E17 }
# visibility: public    # public | spoiler. Private material belongs in private/content/, not here.
# spoilerFrom: S3E17
created: {{date}}
updated: {{date}}
---

Write the article body here in Markdown. Link other records with double-square-bracket wikilinks of the form prefix:id (see docs/CONTENT_GUIDE.md), for example a character link, a Quirk link or an episode link.
