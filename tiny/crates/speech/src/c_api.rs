//! The C interface of sherpa-onnx, the parts that are used here. The library is not part of the app: it is loaded at run time, and only the version that these
//! structures were taken from (c-api.h of 2.0.4) is accepted. Their layout is checked in tests/layout.rs against what a C compiler makes of that header.
use libloading::Library;
use std::ffi::{c_char, c_void, CStr};
use std::path::Path;

pub const VERSION: &str = "2.0.4";

#[repr(C)] #[derive(Clone, Copy)] pub struct FeatureConfig { pub sample_rate: i32, pub feature_dim: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTransducerModelConfig { pub encoder: *const c_char, pub decoder: *const c_char, pub joiner: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineParaformerModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineNemoEncDecCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineWhisperModelConfig { pub encoder: *const c_char, pub decoder: *const c_char, pub language: *const c_char, pub task: *const c_char, pub tail_paddings: i32, pub enable_token_timestamps: i32, pub enable_segment_timestamps: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTdnnModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineSenseVoiceModelConfig { pub model: *const c_char, pub language: *const c_char, pub use_itn: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineMoonshineModelConfig { pub preprocessor: *const c_char, pub encoder: *const c_char, pub uncached_decoder: *const c_char, pub cached_decoder: *const c_char, pub merged_decoder: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineFireRedAsrModelConfig { pub encoder: *const c_char, pub decoder: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineDolphinModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineZipformerCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineCanaryModelConfig { pub encoder: *const c_char, pub decoder: *const c_char, pub src_lang: *const c_char, pub tgt_lang: *const c_char, pub use_pnc: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineWenetCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineOmnilingualAsrCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineMedAsrCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineFunASRNanoModelConfig { pub encoder_adaptor: *const c_char, pub llm: *const c_char, pub embedding: *const c_char, pub tokenizer: *const c_char, pub system_prompt: *const c_char, pub user_prompt: *const c_char, pub max_new_tokens: i32, pub temperature: f32, pub top_p: f32, pub seed: i32, pub language: *const c_char, pub itn: i32, pub hotwords: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineFireRedAsrCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineQwen3ASRModelConfig { pub conv_frontend: *const c_char, pub encoder: *const c_char, pub decoder: *const c_char, pub tokenizer: *const c_char, pub max_total_len: i32, pub max_new_tokens: i32, pub temperature: f32, pub top_p: f32, pub seed: i32, pub hotwords: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineCohereTranscribeModelConfig { pub encoder: *const c_char, pub decoder: *const c_char, pub language: *const c_char, pub use_punct: i32, pub use_itn: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineW2vBertCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct KaldiModelConfig { pub model_dir: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineModelConfig { pub transducer: OfflineTransducerModelConfig, pub paraformer: OfflineParaformerModelConfig, pub nemo_ctc: OfflineNemoEncDecCtcModelConfig, pub whisper: OfflineWhisperModelConfig, pub tdnn: OfflineTdnnModelConfig, pub tokens: *const c_char, pub num_threads: i32, pub debug: i32, pub provider: *const c_char, pub model_type: *const c_char, pub modeling_unit: *const c_char, pub bpe_vocab: *const c_char, pub telespeech_ctc: *const c_char, pub sense_voice: OfflineSenseVoiceModelConfig, pub moonshine: OfflineMoonshineModelConfig, pub fire_red_asr: OfflineFireRedAsrModelConfig, pub dolphin: OfflineDolphinModelConfig, pub zipformer_ctc: OfflineZipformerCtcModelConfig, pub canary: OfflineCanaryModelConfig, pub wenet_ctc: OfflineWenetCtcModelConfig, pub omnilingual: OfflineOmnilingualAsrCtcModelConfig, pub medasr: OfflineMedAsrCtcModelConfig, pub funasr_nano: OfflineFunASRNanoModelConfig, pub fire_red_asr_ctc: OfflineFireRedAsrCtcModelConfig, pub qwen3_asr: OfflineQwen3ASRModelConfig, pub cohere_transcribe: OfflineCohereTranscribeModelConfig, pub w2v_bert_ctc: OfflineW2vBertCtcModelConfig, pub kaldi: KaldiModelConfig }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineLMConfig { pub model: *const c_char, pub scale: f32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct HomophoneReplacerConfig { pub dict_dir: *const c_char, pub lexicon: *const c_char, pub rule_fsts: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineCtcFstDecoderConfig { pub graph: *const c_char, pub max_active: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineRecognizerConfig { pub feat_config: FeatureConfig, pub model_config: OfflineModelConfig, pub lm_config: OfflineLMConfig, pub decoding_method: *const c_char, pub max_active_paths: i32, pub hotwords_file: *const c_char, pub hotwords_score: f32, pub rule_fsts: *const c_char, pub rule_fars: *const c_char, pub blank_penalty: f32, pub hr: HomophoneReplacerConfig, pub ctc_fst_decoder_config: OfflineCtcFstDecoderConfig }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineRecognizerResult { pub text: *const c_char, pub timestamps: *const f32, pub count: i32, pub tokens: *const c_char, pub tokens_arr: *const *const c_char, pub json: *const c_char, pub lang: *const c_char, pub emotion: *const c_char, pub event: *const c_char, pub durations: *const f32, pub ys_log_probs: *const f32, pub segment_timestamps: *const f32, pub segment_durations: *const f32, pub segment_texts: *const c_char, pub segment_texts_arr: *const *const c_char, pub segment_count: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct SileroVadModelConfig { pub model: *const c_char, pub threshold: f32, pub min_silence_duration: f32, pub min_speech_duration: f32, pub window_size: i32, pub max_speech_duration: f32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct TenVadModelConfig { pub model: *const c_char, pub threshold: f32, pub min_silence_duration: f32, pub min_speech_duration: f32, pub window_size: i32, pub max_speech_duration: f32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct VadModelConfig { pub silero_vad: SileroVadModelConfig, pub sample_rate: i32, pub num_threads: i32, pub provider: *const c_char, pub debug: i32, pub ten_vad: TenVadModelConfig }
#[repr(C)] #[derive(Clone, Copy)] pub struct OnlineTransducerModelConfig { pub encoder: *const c_char, pub decoder: *const c_char, pub joiner: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OnlineParaformerModelConfig { pub encoder: *const c_char, pub decoder: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OnlineZipformer2CtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OnlineNemoCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OnlineToneCtcModelConfig { pub model: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OnlineModelConfig { pub transducer: OnlineTransducerModelConfig, pub paraformer: OnlineParaformerModelConfig, pub zipformer2_ctc: OnlineZipformer2CtcModelConfig, pub tokens: *const c_char, pub num_threads: i32, pub provider: *const c_char, pub debug: i32, pub model_type: *const c_char, pub modeling_unit: *const c_char, pub bpe_vocab: *const c_char, pub tokens_buf: *const c_char, pub tokens_buf_size: i32, pub nemo_ctc: OnlineNemoCtcModelConfig, pub t_one_ctc: OnlineToneCtcModelConfig, pub kaldi: KaldiModelConfig }
#[repr(C)] #[derive(Clone, Copy)] pub struct KeywordSpotterConfig { pub feat_config: FeatureConfig, pub model_config: OnlineModelConfig, pub max_active_paths: i32, pub num_trailing_blanks: i32, pub keywords_score: f32, pub keywords_threshold: f32, pub keywords_file: *const c_char, pub keywords_buf: *const c_char, pub keywords_buf_size: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct KeywordResult { pub keyword: *const c_char, pub tokens: *const c_char, pub tokens_arr: *const *const c_char, pub count: i32, pub timestamps: *const f32, pub start_time: f32, pub json: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct SpeakerEmbeddingExtractorConfig { pub model: *const c_char, pub num_threads: i32, pub debug: i32, pub provider: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsVitsModelConfig { pub model: *const c_char, pub lexicon: *const c_char, pub tokens: *const c_char, pub data_dir: *const c_char, pub noise_scale: f32, pub noise_scale_w: f32, pub length_scale: f32, pub dict_dir: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsMatchaModelConfig { pub acoustic_model: *const c_char, pub vocoder: *const c_char, pub lexicon: *const c_char, pub tokens: *const c_char, pub data_dir: *const c_char, pub noise_scale: f32, pub length_scale: f32, pub dict_dir: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsKokoroModelConfig { pub model: *const c_char, pub voices: *const c_char, pub tokens: *const c_char, pub data_dir: *const c_char, pub length_scale: f32, pub dict_dir: *const c_char, pub lexicon: *const c_char, pub lang: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsKittenModelConfig { pub model: *const c_char, pub voices: *const c_char, pub tokens: *const c_char, pub data_dir: *const c_char, pub length_scale: f32, pub lexicon: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsZipvoiceModelConfig { pub tokens: *const c_char, pub encoder: *const c_char, pub decoder: *const c_char, pub vocoder: *const c_char, pub data_dir: *const c_char, pub lexicon: *const c_char, pub feat_scale: f32, pub t_shift: f32, pub target_rms: f32, pub guidance_scale: f32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsPocketModelConfig { pub lm_flow: *const c_char, pub lm_main: *const c_char, pub encoder: *const c_char, pub decoder: *const c_char, pub text_conditioner: *const c_char, pub vocab_json: *const c_char, pub token_scores_json: *const c_char, pub voice_embedding_cache_capacity: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsSupertonicModelConfig { pub duration_predictor: *const c_char, pub text_encoder: *const c_char, pub vector_estimator: *const c_char, pub vocoder: *const c_char, pub tts_json: *const c_char, pub unicode_indexer: *const c_char, pub voice_style: *const c_char }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsModelConfig { pub vits: OfflineTtsVitsModelConfig, pub num_threads: i32, pub debug: i32, pub provider: *const c_char, pub matcha: OfflineTtsMatchaModelConfig, pub kokoro: OfflineTtsKokoroModelConfig, pub kitten: OfflineTtsKittenModelConfig, pub zipvoice: OfflineTtsZipvoiceModelConfig, pub pocket: OfflineTtsPocketModelConfig, pub supertonic: OfflineTtsSupertonicModelConfig }
#[repr(C)] #[derive(Clone, Copy)] pub struct OfflineTtsConfig { pub model: OfflineTtsModelConfig, pub rule_fsts: *const c_char, pub max_num_sentences: i32, pub rule_fars: *const c_char, pub silence_scale: f32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct GenerationConfig { pub silence_scale: f32, pub speed: f32, pub sid: i32, pub reference_audio: *const f32, pub reference_audio_len: i32, pub reference_sample_rate: i32, pub reference_text: *const c_char, pub num_steps: i32, pub extra: *const c_char, pub phoneme_codepoints: *const i32, pub phoneme_codepoints_lens: *const i32, pub phoneme_codepoints_num_sentences: i32, pub tokens: *const *const c_char, pub tokens_lens: *const i32, pub tokens_num_sentences: i32 }
#[repr(C)] #[derive(Clone, Copy)] pub struct GeneratedAudio { pub samples: *const f32, pub n: i32, pub sample_rate: i32 }

pub type Handle = *const c_void;
macro_rules! library {
    ($($field:ident = $symbol:literal: fn($($arg:ty),*) $(-> $ret:ty)?;)*) => {
        /// The functions, and the libraries they live in: these are never unloaded, because threads of theirs may still run.
        pub struct Sherpa { $(pub $field: unsafe extern "C" fn($($arg),*) $(-> $ret)?,)* }
        impl Sherpa {
            fn of(lib: &'static Library) -> Result<Self, String> { Ok(Sherpa { $($field: unsafe { *lib.get($symbol).map_err(|e| format!("the speech library does not fit: {e}"))? },)* }) }
        }
    };
}
library! {
    version = b"SherpaOnnxGetVersionStr\0": fn() -> *const c_char;
    recogniser = b"SherpaOnnxCreateOfflineRecognizer\0": fn(*const OfflineRecognizerConfig) -> Handle;
    recogniser_drop = b"SherpaOnnxDestroyOfflineRecognizer\0": fn(Handle);
    offline_stream = b"SherpaOnnxCreateOfflineStream\0": fn(Handle) -> Handle;
    offline_stream_drop = b"SherpaOnnxDestroyOfflineStream\0": fn(Handle);
    offline_accept = b"SherpaOnnxAcceptWaveformOffline\0": fn(Handle, i32, *const f32, i32);
    offline_option = b"SherpaOnnxOfflineStreamSetOption\0": fn(Handle, *const c_char, *const c_char);
    offline_decode = b"SherpaOnnxDecodeOfflineStream\0": fn(Handle, Handle);
    offline_result = b"SherpaOnnxGetOfflineStreamResult\0": fn(Handle) -> *const OfflineRecognizerResult;
    offline_result_drop = b"SherpaOnnxDestroyOfflineRecognizerResult\0": fn(*const OfflineRecognizerResult);
    vad = b"SherpaOnnxCreateVoiceActivityDetector\0": fn(*const VadModelConfig, f32) -> Handle;
    vad_drop = b"SherpaOnnxDestroyVoiceActivityDetector\0": fn(Handle);
    vad_accept = b"SherpaOnnxVoiceActivityDetectorAcceptWaveform\0": fn(Handle, *const f32, i32);
    vad_empty = b"SherpaOnnxVoiceActivityDetectorEmpty\0": fn(Handle) -> i32;
    vad_detected = b"SherpaOnnxVoiceActivityDetectorDetected\0": fn(Handle) -> i32;
    vad_pop = b"SherpaOnnxVoiceActivityDetectorPop\0": fn(Handle);
    vad_reset = b"SherpaOnnxVoiceActivityDetectorReset\0": fn(Handle);
    spotter = b"SherpaOnnxCreateKeywordSpotter\0": fn(*const KeywordSpotterConfig) -> Handle;
    spotter_drop = b"SherpaOnnxDestroyKeywordSpotter\0": fn(Handle);
    spotter_stream = b"SherpaOnnxCreateKeywordStream\0": fn(Handle) -> Handle;
    spotter_ready = b"SherpaOnnxIsKeywordStreamReady\0": fn(Handle, Handle) -> i32;
    spotter_decode = b"SherpaOnnxDecodeKeywordStream\0": fn(Handle, Handle);
    spotter_result = b"SherpaOnnxGetKeywordResult\0": fn(Handle, Handle) -> *const KeywordResult;
    spotter_result_drop = b"SherpaOnnxDestroyKeywordResult\0": fn(*const KeywordResult);
    online_accept = b"SherpaOnnxOnlineStreamAcceptWaveform\0": fn(Handle, i32, *const f32, i32);
    online_finished = b"SherpaOnnxOnlineStreamInputFinished\0": fn(Handle);
    online_drop = b"SherpaOnnxDestroyOnlineStream\0": fn(Handle);
    voices = b"SherpaOnnxCreateSpeakerEmbeddingExtractor\0": fn(*const SpeakerEmbeddingExtractorConfig) -> Handle;
    voices_drop = b"SherpaOnnxDestroySpeakerEmbeddingExtractor\0": fn(Handle);
    voices_size = b"SherpaOnnxSpeakerEmbeddingExtractorDim\0": fn(Handle) -> i32;
    voices_stream = b"SherpaOnnxSpeakerEmbeddingExtractorCreateStream\0": fn(Handle) -> Handle;
    voices_compute = b"SherpaOnnxSpeakerEmbeddingExtractorComputeEmbedding\0": fn(Handle, Handle) -> *const f32;
    voices_result_drop = b"SherpaOnnxSpeakerEmbeddingExtractorDestroyEmbedding\0": fn(*const f32);
    tts = b"SherpaOnnxCreateOfflineTts\0": fn(*const OfflineTtsConfig) -> Handle;
    tts_drop = b"SherpaOnnxDestroyOfflineTts\0": fn(Handle);
    tts_make = b"SherpaOnnxOfflineTtsGenerateWithConfig\0": fn(Handle, *const c_char, *const GenerationConfig, Handle, Handle) -> *const GeneratedAudio;
    tts_audio_drop = b"SherpaOnnxDestroyOfflineTtsGeneratedAudio\0": fn(*const GeneratedAudio);
}

/// What the two libraries are called on this system: the engine, and the one it needs.
pub const FILES: [&str; 2] = if cfg!(windows) { ["sherpa-onnx-c-api.dll", "onnxruntime.dll"] } else if cfg!(target_os = "macos") { ["libsherpa-onnx-c-api.dylib", "libonnxruntime.dylib"] } else { ["libsherpa-onnx-c-api.so", "libonnxruntime.so"] };

/// The one that is needed goes first and by its full path: Windows has an older onnxruntime.dll of its own in its system folder, and on Linux nobody else would look here.
#[cfg(unix)]
fn open(file: &Path) -> Result<Library, String> { use libloading::os::unix; unsafe { unix::Library::open(Some(file), unix::RTLD_NOW | unix::RTLD_GLOBAL) }.map(Into::into).map_err(|e| e.to_string()) }
#[cfg(windows)]
fn open(file: &Path) -> Result<Library, String> { use libloading::os::windows; unsafe { windows::Library::load_with_flags(file, windows::LOAD_WITH_ALTERED_SEARCH_PATH) }.map(Into::into).map_err(|e| e.to_string()) }

pub fn load(dir: &Path) -> Result<Sherpa, String> {
    for f in FILES { if !dir.join(f).is_file() { return Err(format!("The speech library is not there: {f}")); } }
    let short = |e: String| format!("The speech library does not start: {}", e.lines().next().unwrap_or(""));
    std::mem::forget(open(&dir.join(FILES[1])).map_err(short)?);
    let lib: &'static Library = Box::leak(Box::new(open(&dir.join(FILES[0])).map_err(short)?));
    let s = Sherpa::of(lib)?; let v = unsafe { CStr::from_ptr((s.version)()) }.to_string_lossy().into_owned();
    if v != VERSION { return Err(format!("The speech library is version {v}, not {VERSION}")); }
    Ok(s)
}
