# Final Project Report
## Summary
MyPomo hinges on the **Pomodoro Technique**, which typically breaks work into 25-minute intervals with 5-minute breaks. In the past, I've used pomodoro timers to better manage my workflow and motivation—but I wanted more flexibility and customization options. MyPomo solves this problem by allowing users to customize their own pomodoro timer, including interval and break times, themes, and music.

### Architecture
![MyPomo system layout](./mypomo_layout2.png)

### ERD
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
### Demo
![MyPomo demonstration](./demo_preview.gif)     
*Note: The video preview will not include audio. The MP4 may be downloaded if desired.*  
https://github.com/piperin1/mypomo-cs452/blob/main/mypomo-demo.mp4

## Learning Takeaways
- Browser storage, while seemingly limited, provides extensive customization opportunities and local file storage. While it is not synchronized across devices, browser storage is surprisingly portable when employing JSON exports.
- Media-heavy web applications require thoughtful performance features in order to maintain usability. Due to the limited storage space and client-side environment, it was critical to make certain choices early on, such as compressing built-in audio files and pausing animations in hidden tabs.
- Smaller details often mattered the most. When testing out the application myself, I quickly noticed minor bugs and opted to address them through small yet impactful changes, such as crossfading ambient sound loops and preloading animations in order to prioritize quality.

## AI Disclosures
**This project does not integrate with an AI API.**     

Generative AI coding tools were used during the construction of MyPomo, including many behind-the-scenes JavaScript files that were co-engineered with Claude. All artwork and music, however, are AI-free. Throughout the development of MyPomo, generative AI was reserved for specialized coding tasks while creative components were human-made. This approach allowed additional time for creating custom animations, for example. 

## Personal Interest
As someone with ADHD and other psychological factors that make typical workflows difficult, I was personally excited to develop an application that would cater to my needs while being extremely customizable. As previously stated, I've used pomodoro timers in the past to better manage my workflow and motivation. My favorite ones included cartoon animals, relaxing music, and natural ambience; they improved my motivation to complete tasks and simultaneously kept me accountable. I wanted to share this technique with others, but in a way that was more personal to each individual. MyPomo's customization options accomplish just that, and I am so eager to offer this tool to others who share my struggles.

## Additional Notes
### Scaling
With each user's database living on their own browser, MyPomo handles scaling by design. GitHub Pages serves static files with soft limits on site size and monthly bandwidth, meaning heavy usage of built-in tracks may be the only feature to hit a ceiling. Every MP3 file can be compressed even further from its current state, making GitHub's limits rather minor. 

### Performance
Several features of MyPomo are dedicated to serving users with optimal application performance:
- Hour-long tracks only download when the user presses play
- Scene modules only load when chosen and actively viewed in the browser pane
- Particle counts scale with screen size, and the drawing resolution is capped
- Animation frames are fully loaded before appearing, preventing any visual stuttering
- The timer counts down to an end timestamp to ensure accuracy, even when the browser slows down background tabs

### Fault Tolerance and Concurrency
Though MyPomo has limited concurrency—following a "last write wins" format for concurrent tab race conditions—it can still be run by one user across multiple devices, given that localStorage settings have been ported accordingly. Certain fault tolerance features aim to make this process smooth for all users, such as:
- Pre-configured default settings replace any missing or corrupted save data
- The preferences export serves as a manual backup
- Even during periods of low disk space, the application asks the browser to keep stored data

### Authentication
MyPomo intentionally has no login. All data stays in the user's own browser, so there's nothing on a server to protect and no personal data is collected; the trade-off is no automatic syncing between devices, which JSON export/import partly covers.
