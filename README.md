# MyPomo — A Customizable Pomodoro Timer

## Summary
MyPomo hinges on the **Pomodoro Technique**, which typically breaks work into 25-minute intervals with 5-minute breaks. In the past, I've used pomodoro timers to better manage my workflow and motivation—but I wanted more flexibility and customization options. MyPomo solves this problem by allowing users to customize their own pomodoro timer, including interval and break times, themes, and music. As a web application, MyPomo can be accessed by anyone with an internet connection. 

Supported by the browser's local storage, MyPomo will remember user preferences and allows individuals to export and import their data. MyPomo aims to benefit individuals who need additional support in their workflow management, task motivation, and more.

## ERD
```mermaid
erDiagram
  PALETTE |o--o{ PREFERENCES : "preset"
  FONT ||--o{ PREFERENCES : "font"
  SOUND ||--o{ PREFERENCES : "start/end sound"
  SCENE ||--o{ PREFERENCES : "scene"
  COMPANION ||--o{ PREFERENCES : "companion"
  BUILTIN_TRACK |o--o{ PREFERENCES : "music"
  UPLOADED_TRACK |o--o{ PREFERENCES : "music"
 
  PREFERENCES {
    string presetId FK
    string primary
    string secondary
    string accent
    string font FK
    int workMin
    int shortBreakMin
    int longBreakMin
    string sourceKind
    string trackId FK
    string startSound FK
    string endSound FK
    string sceneId FK
    string companion FK
  }
  SESSION {
    string id PK
    string type
    float plannedMin
    datetime startedAt
    datetime endedAt
    boolean completed
  }
  CUSTOM_PALETTE {
    string id PK
    string name
    string primary
    string secondary
    string accent
  }
  UPLOADED_TRACK {
    string id PK
    string name
    int size
    int addedAt
    blob audio
  }
  PALETTE {
    string id PK
    string name
  }
  FONT {
    string id PK
    string name
  }
  SOUND {
    string id PK
    string file
  }
  SCENE {
    string id PK
    string name
  }
  COMPANION {
    string id PK
    int fps
  }
  BUILTIN_TRACK {
    string id PK
    string file
  }
```
## System Design
![MyPomo system layout](./mypomo_layout2.png)
## Daily Goals
- Spend at least ~1hr developing MyPomo application
- Develop with usability in mind
- Approach MyPomo tasks strategically rather than spontaneously