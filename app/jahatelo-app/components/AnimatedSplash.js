import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View, Image, AccessibilityInfo } from 'react-native';
import LottieView from 'lottie-react-native';
import useTheme from '../hooks/useTheme';

export default function AnimatedSplash({ onFinish, onReady }) {
  const { colors } = useTheme();
  const didSignalReady = useRef(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Valores de animación
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const pinDropAnim = useRef(new Animated.Value(-50)).current;
  const textFadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      setReduceMotion(enabled);
    });
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      // Saltar toda la secuencia animada: establecer valores finales inmediatamente
      fadeAnim.setValue(1);
      scaleAnim.setValue(1);
      pinDropAnim.setValue(0);
      textFadeAnim.setValue(1);
      return;
    }

    // Secuencia de entrada del logo
    Animated.sequence([
      // 1. Fade in + Scale up del corazón
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 40,
          friction: 6,
          useNativeDriver: true,
        }),
      ]),
      // 2. Pin drop + Fade in del texto en paralelo
      Animated.parallel([
        Animated.spring(pinDropAnim, {
          toValue: 0,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        // Texto aparece mientras el pin cae
        Animated.sequence([
          Animated.delay(0), // Sin delay, comienza inmediatamente con el pin drop
          Animated.timing(textFadeAnim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
      ]),
      // 3. Delay pequeño
      Animated.delay(150),
    ]).start();
  }, [reduceMotion, fadeAnim, scaleAnim, pinDropAnim, textFadeAnim]);

  const handleLayout = () => {
    if (didSignalReady.current) return;
    didSignalReady.current = true;
    onReady?.();
    // Si reduceMotion está activo, llamar onFinish inmediatamente después de onReady
    if (reduceMotion) {
      onFinish?.();
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]} onLayout={handleLayout}>
      {/* Logo oficial con Lottie (30% más grande) */}
      <Animated.View
        style={[
          styles.logoContainer,
          {
            opacity: fadeAnim,
            transform: [
              { scale: scaleAnim },
              { translateY: pinDropAnim },
            ],
          },
        ]}
      >
        <LottieView
          source={require('../assets/logo-lottie.json')}
          autoPlay={!reduceMotion}
          loop={false}
          onAnimationFinish={() => {
            if (!reduceMotion) {
              onFinish?.();
            }
          }}
          style={styles.logo}
        />
      </Animated.View>

      {/* Wordmark "Jahatelo" debajo */}
      <Animated.View
        style={[
          styles.textContainer,
          {
            opacity: textFadeAnim,
          },
        ]}
      >
        <Image
          source={require('../assets/logo-text-gradient.png')}
          style={styles.text}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    width: 338,
    height: 338,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },
  logo: {
    width: 338,
    height: 338,
  },
  textContainer: {
    width: 220,
    height: 66,
    marginTop: -30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    width: '100%',
    height: '100%',
  },
});