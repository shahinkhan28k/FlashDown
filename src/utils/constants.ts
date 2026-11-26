export const BUILTIN_SAMPLE_PATHS = new Set([
  '/api/samples/tokyo-rain-720p.mp4',
  '/api/samples/tokyo-rain-480p.mp4',
  '/api/samples/midnight-session.mp3',
]);

export const QUICK_SAMPLE_MEDIA = [
  {
    id: 'sample-video',
    title: 'Tokyo Rain Documentary (720p MP4)',
    subtitle: 'Permitted direct video · Range resumable',
    url: '/api/samples/tokyo-rain-720p.mp4',
    kind: 'video' as const,
    thumbnailUrl: '/src/assets/images/sample_media_city_1795711099141.jpg',
  },
  {
    id: 'sample-audio',
    title: 'Midnight Synth Session (192kbps MP3)',
    subtitle: 'Permitted direct audio · Offline ready',
    url: '/api/samples/midnight-session.mp3',
    kind: 'audio' as const,
    thumbnailUrl: '/src/assets/images/sample_audio_cover_1795711098671.jpg',
  },
  {
    id: 'sample-youtube',
    title: 'Big Buck Bunny (Official YouTube Embed)',
    subtitle: 'Official oEmbed + In-App Playback',
    url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    kind: 'video' as const,
    thumbnailUrl: '',
  },
];

export const KOTLIN_SHARE_INTENT_SNIPPET = `// AndroidManifest.xml (com.flashdown.app)
<activity
    android:name=".ShareReceiverActivity"
    android:exported="true"
    android:launchMode="singleTask">
    <intent-filter>
        <action android:name="android.intent.action.SEND" />
        <category android:name="android.intent.category.DEFAULT" />
        <data android:mimeType="text/plain" />
    </intent-filter>
</activity>

// ShareReceiverActivity.kt
class ShareReceiverActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty()
            val extractedUrl = Regex("https?://\\\\S+").find(sharedText)?.value
            if (extractedUrl != null) {
                DownloadCoordinator.inspectAndQueue(
                    context = applicationContext,
                    url = extractedUrl,
                    autoStartIfPermitted = true
                )
            }
        }
        finish()
    }
}`;
