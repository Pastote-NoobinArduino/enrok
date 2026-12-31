import { Course } from '../../types/chess';
import { viennaCourse } from './vienna';
import { caroKannCourse } from './caroKann';
import {
  italianCourse,
  londonCourse,
  queensGambitCourse,
  ruyLopezCourse,
} from './classicsWhite';
import {
  sicilianCourse,
  frenchCourse,
  kidCourse,
  scandinavianCourse,
} from './classicsBlack';

export const BUILTIN_COURSES: Course[] = [
  // Featured courses requested by the user
  viennaCourse,
  caroKannCourse,
  // Classic White repertoire
  italianCourse,
  londonCourse,
  queensGambitCourse,
  ruyLopezCourse,
  // Classic Black repertoire
  sicilianCourse,
  frenchCourse,
  kidCourse,
  scandinavianCourse,
];
