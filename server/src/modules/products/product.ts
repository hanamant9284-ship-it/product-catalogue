export type Product = {
  id: number;
  title: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  rating: {
    average: number;
    count: number;
  };
};
