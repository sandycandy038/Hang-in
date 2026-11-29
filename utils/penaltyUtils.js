// src/utils/penaltyUtils.js

/**
 * دالة لتفحص هل العقوبة ما زالت سارية أم انتهت مدتها
 * @param {string|null} expiryDateString - تاريخ انتهاء العقوبة
 * @returns {boolean} - ترجع true لو العقوبة لسه شغال تاريخها
 */
export const isPenaltyActive = (expiryDateString) => {
  if (!expiryDateString) return false;
  
  const expiryDate = new Date(expiryDateString);
  const now = new Date();
  
  return expiryDate > now; // ترجع true لو تاريخ الانتهاء أكبر من الوقت الحالي
};