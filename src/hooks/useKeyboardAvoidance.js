import { useState, useEffect, useRef } from 'react';
import { Keyboard, Dimensions, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Tracks keyboard visibility and computes reliable Android bottom padding
 * for edge-to-edge layouts where KeyboardAvoidingView's screenY offset is 0.
 */
export const useKeyboardAvoidance = ({ onShow } = {}) => {
  const insets = useSafeAreaInsets();
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);

  const restingHeightRef = useRef(0);
  const onShowRef = useRef(onShow);
  onShowRef.current = onShow;

  useEffect(() => {
    const dimSub = Dimensions.addEventListener('change', () => {
      restingHeightRef.current = 0;
    });

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const reportedHeight = e?.endCoordinates?.height || 0;
      setKeyboardHeight(reportedHeight);
      setIsKeyboardVisible(true);
      if (onShowRef.current) {
        onShowRef.current();
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      setIsKeyboardVisible(false);
    });

    return () => {
      dimSub.remove();
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleContainerLayout = (e) => {
    const nextHeight = e.nativeEvent.layout.height;
    setContainerHeight(nextHeight);
    if (nextHeight > restingHeightRef.current) {
      restingHeightRef.current = nextHeight;
    }
  };

  const shrunkBy =
    restingHeightRef.current > 0 && containerHeight > 0
      ? Math.max(0, restingHeightRef.current - containerHeight)
      : 0;

  const androidBottomPadding =
    Platform.OS === 'android' && isKeyboardVisible
      ? Math.max(0, keyboardHeight + insets.bottom - shrunkBy)
      : 0;

  return {
    insets,
    isKeyboardVisible,
    androidBottomPadding,
    handleContainerLayout,
  };
};
