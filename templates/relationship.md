---
# Usage: npm run new relationship <id> <character-id> <character-id>
type: friendship      # romantic | friendship | family | rivalry | mentorship | professional | former | complicated
# subtype: ""
participants:         # two or more characters, by id
  - { character: {{arg1}}, role: "" }   # family roles: parent, child, spouse, sibling, guardian, ward, grandparent, grandchild, relative
  - { character: {{arg2}}, role: "" }
status: current       # current | developing | former | strained | complicated | undefined | unknown
summary: ""
# history is oldest first; append new entries, never delete old ones
# history:
#   - { episode: S3E17, text: "", status: current }
created: {{date}}
updated: {{date}}
---
