import { useCallback, useMemo, useRef, useState } from "react";

declare global {
  interface Window {
    webkitSpeechRecognition?: new () => SpeechRecognition;
    SpeechRecognition?: new () => SpeechRecognition;
  }
}

export function useSpeechAssistant() {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const RecognitionCtor = useMemo(() => window.SpeechRecognition || window.webkitSpeechRecognition, []);

  const speak = useCallback((text: string) => {
    if (!("speechSynthesis" in window)) {
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-CN";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, []);

  const startListening = useCallback(async (): Promise<string> => {
    if (!RecognitionCtor) {
      setSupported(false);
      throw new Error("当前浏览器不支持语音识别");
    }
    return new Promise((resolve, reject) => {
      const recognition = new RecognitionCtor();
      recognition.lang = "zh-CN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;
      setListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setListening(false);
        resolve(transcript);
      };
      recognition.onerror = () => {
        setListening(false);
        reject(new Error("语音识别失败，请检查麦克风权限"));
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognition.start();
    });
  }, [RecognitionCtor]);

  return { supported, listening, startListening, speak };
}
