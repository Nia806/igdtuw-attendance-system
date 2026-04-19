let ioRef = null;

export const setSocketIO = (io) => {
  ioRef = io;
};

export const getSocketIO = () => ioRef;
